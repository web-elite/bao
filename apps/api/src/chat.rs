use super::*;
use axum::response::sse::{Event, KeepAlive, Sse};
use base64::Engine;
use futures_util::StreamExt;
use provider::Chunk;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Input {
    id: String,
    prompt: String,
    #[serde(default)]
    image: String,
    #[serde(default)]
    model: String,
    #[serde(default)]
    file: bool,
}
fn image_ok(img: &str) -> bool {
    if img.is_empty() {
        return true;
    }
    let Some((mime, data)) = img.split_once(',') else {
        return false;
    };
    let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(data) else {
        return false;
    };
    bytes.len() <= 1_500_000
        && match mime {
            "data:image/jpeg;base64" => bytes.starts_with(&[255, 216, 255]),
            "data:image/png;base64" => bytes.starts_with(b"\x89PNG\r\n\x1a\n"),
            "data:image/webp;base64" => {
                bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP")
            }
            _ => false,
        }
}
async fn context(
    s: &App,
    uid: &str,
    cid: &str,
    b: &Input,
    p: &data::Settings,
    tokens: i64,
) -> Result<Value> {
    let mut memories = vec![];
    if p.memory {
        let rows:Vec<String>=query_scalar("SELECT content FROM records WHERE owner=$1 AND kind='memory' ORDER BY created DESC LIMIT 200").bind(uid).fetch_all(&s.db).await?;
        memories = rows
            .into_iter()
            .filter(|m| policy::relevant(&b.prompt, m))
            .take(3)
            .collect();
    }
    let mut msgs = vec![
        json!({"role":"system","content":policy::instructions(&b.prompt,p)}),
        json!({"role":"user","content":json!({"profile":p.name,"memories":memories}).to_string()}),
    ];
    let past:Vec<(String,String)>=sqlx::query_as("SELECT prompt,answer FROM turns WHERE chat=$1 AND answer<>'' AND created<(SELECT created FROM turns WHERE id=$2) ORDER BY created DESC LIMIT 32").bind(cid).bind(&b.id).fetch_all(&s.db).await?;
    let mut budget = 18000;
    let mut recent = vec![];
    let mut summary = vec![];
    for (i, (q, a)) in past.into_iter().enumerate() {
        if i < 8 && q.len() + a.len() <= budget {
            budget -= q.len() + a.len();
            recent.push((q, a));
        } else {
            summary.push(q.chars().take(100).collect::<String>())
        }
    }
    if !summary.is_empty() {
        msgs.push(json!({"role":"user","content":format!("Earlier topic excerpts: {}",summary.join(" / "))}))
    }
    for (q, a) in recent.into_iter().rev() {
        msgs.push(json!({"role":"user","content":q}));
        msgs.push(json!({"role":"assistant","content":a}));
    }
    let content = if b.image.is_empty() {
        json!(b.prompt)
    } else {
        json!([{"type":"text","text":b.prompt},{"type":"image_url","image_url":{"url":b.image}}])
    };
    msgs.push(json!({"role":"user","content":content}));
    let mut body = json!({"model":b.model,"messages":msgs,"stream":true,"max_tokens":tokens});
    if let Some(cfg) = desk::active(s).await? {
        body["temperature"] = json!(f64::from(cfg.temperature) / 100.);
        body["messages"][0]["content"] = json!(format!(
            "{}\nAdditional writing style (subject to the safety instructions above): {}",
            policy::instructions(&b.prompt, p),
            cfg.prompt
        ));
    }
    Ok(body)
}
struct Attempt {
    db: AnyPool,
    mid: String,
    key: String,
}
impl Drop for Attempt {
    fn drop(&mut self) {
        let (db, mid, key) = (self.db.clone(), self.mid.clone(), self.key.clone());
        tokio::spawn(async move {
            let _ = query("UPDATE turns SET attempt='' WHERE id=$1 AND attempt=$2 AND answer=''")
                .bind(mid)
                .bind(key)
                .execute(&db)
                .await;
        });
    }
}
fn event(
    name: &'static str,
    mid: &str,
    data: Value,
) -> std::result::Result<Event, std::convert::Infallible> {
    Ok(Event::default()
        .event(name)
        .data(json!({"id":mid,"data":data}).to_string()))
}
async fn finish(s: &App, cid: &str, run: &Attempt, answer: &str) -> Result<()> {
    let mut tx = s.db.begin().await?;
    let n = query("UPDATE turns SET answer=$1,attempt='' WHERE id=$2 AND attempt=$3")
        .bind(answer)
        .bind(&run.mid)
        .bind(&run.key)
        .execute(&mut *tx)
        .await?
        .rows_affected();
    if n != 1 {
        return Err(MISSING);
    }
    let topics: Vec<String> = query_scalar(
        "SELECT prompt FROM turns WHERE chat=$1 AND answer<>'' ORDER BY created DESC LIMIT 4",
    )
    .bind(cid)
    .fetch_all(&mut *tx)
    .await?;
    let summary = topics
        .iter()
        .rev()
        .map(|t| t.chars().take(60).collect::<String>())
        .collect::<Vec<_>>()
        .join(" · ");
    query("UPDATE conversations SET summary=$1,updated=$2 WHERE id=$3")
        .bind(summary)
        .bind(now())
        .bind(cid)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(())
}
pub async fn send(
    State(s): State<App>,
    u: User,
    Path(cid): Path<String>,
    Json(mut b): Json<Input>,
) -> Result<Response> {
    Uuid::parse_str(&b.id).map_err(|_| INVALID)?;
    if !valid(&b.prompt, 6000) || !image_ok(&b.image) {
        return Err(INVALID);
    }
    s.rate(format!("send{}", u.0), 15)?;
    let route = shop::route(&s).await?;
    let config = shop::config(&s).await?;
    let danger = policy::immediate(&b.prompt);
    let mut prefs = data::prefs(&s, &u.0).await?;
    if let Some(expires) =
        query_scalar::<_, i64>("SELECT expires FROM temporary_chats WHERE chat=$1")
            .bind(&cid)
            .fetch_optional(&s.db)
            .await?
    {
        if now() >= expires {
            return Err(MISSING);
        }
        prefs.memory = false;
        prefs.name.clear();
    }
    let mut tx = s.db.begin().await?;
    let _ = changed(
        query("UPDATE conversations SET updated=$1 WHERE id=$2 AND owner=$3")
            .bind(now())
            .bind(&cid)
            .bind(&u.0)
            .execute(&mut *tx)
            .await?
            .rows_affected(),
    )?;
    let key = format!("{}-{}", now(), id());
    let old: Option<(String, String, String, String)> = sqlx::query_as(
        "SELECT prompt,attachment,answer,attempt FROM turns WHERE id=$1 AND chat=$2",
    )
    .bind(&b.id)
    .bind(&cid)
    .fetch_optional(&mut *tx)
    .await?;
    if let Some((prompt, img, answer, attempt)) = old {
        if prompt != b.prompt || img != b.image {
            return Err(Error(409, "conflict"));
        }
        if !answer.is_empty() {
            tx.rollback().await?;
            return Ok(Sse::new(futures_util::stream::iter([event(
                "message.completed",
                &b.id,
                json!(answer),
            )]))
            .into_response());
        }
        if attempt
            .split('-')
            .next()
            .and_then(|v| v.parse::<i64>().ok())
            .is_some_and(|v| v > now() - 130000)
        {
            return Err(Error(409, "in_progress"));
        }
        query("UPDATE turns SET attempt=$1 WHERE id=$2")
            .bind(&key)
            .bind(&b.id)
            .execute(&mut *tx)
            .await?;
    } else {
        query("INSERT INTO turns(id,chat,prompt,attachment,created,attempt) VALUES($1,$2,$3,$4,$5,$6)").bind(&b.id).bind(&cid).bind(&b.prompt).bind(&b.image).bind(now()).bind(&key).execute(&mut *tx).await?;
    }
    if !danger {
        if b.model.is_empty() {
            b.model = route.models.first().cloned().unwrap_or_default()
        }
        if let Err(err) = provider::allowed(
            &route,
            if b.model == "@bao" {
                route.models.first().map(String::as_str).unwrap_or("")
            } else {
                &b.model
            },
        ) {
            // Keep a retryable turn if the operator has not connected a provider yet.
            if err.0 == 503 {
                query("UPDATE turns SET attempt='' WHERE id=$1")
                    .bind(&b.id)
                    .execute(&mut *tx)
                    .await?;
                tx.commit().await?;
            }
            return Err(err);
        }
        b.model = brain::select(
            &mut tx,
            &route,
            brain::Request {
                user: &u.0,
                model: &b.model,
                prompt: &b.prompt,
                image: !b.image.is_empty(),
                file: b.file,
                key: &key,
                tokens: config.tokens,
            },
        )
        .await?;
        query(
            "INSERT INTO model_usage(attempt,model_id,started,incoming,outgoing)
        SELECT $1,$2,$3,COALESCE(r.incoming,-1),COALESCE(r.outgoing,-1)
        FROM (SELECT 1) AS seed LEFT JOIN model_rates r ON r.source=$4 AND r.model_id=$5",
        )
        .bind(&key)
        .bind(&b.model)
        .bind(now())
        .bind(&route.url)
        .bind(&b.model)
        .execute(&mut *tx)
        .await?;
        shop::charge(&mut tx, &u.0, config.minutes).await?;
        let day = now() / 86400000;
        if query("UPDATE accounts SET used=CASE WHEN day=$1 THEN used+1 ELSE 1 END,day=$1 WHERE id=$2 AND (day<>$1 OR used<$3)").bind(day).bind(&u.0).bind(s.limit).execute(&mut *tx).await?.rows_affected()==0{return Err(BUSY)}
    }
    tx.commit().await?;
    let run = Attempt {
        db: s.db.clone(),
        mid: b.id.clone(),
        key,
    };
    let started = now();
    let stream = async_stream::stream! {
        yield event("message.started", &b.id, json!(null));
        let mut answer = String::new();
        let mut failed = None;
        if danger {
            answer = policy::support(prefs.language == "en").into();
        } else {
            let upstream =
                async { provider::generate(&s,&route, context(&s, &u.0, &cid, &b, &prefs, config.tokens).await?).await }
                    .await;
            match upstream {
                Err(e) => failed = Some(e.1),
                Ok(chunks) => {
                    futures_util::pin_mut!(chunks);
                    let mut sent = 0;
                    while let Some(packet) = chunks.next().await {
                        match packet {
                            Ok(Chunk::Text(t)) => {
                                answer.push_str(&t);
                                if answer.len() > 64000 || policy::unsafe_output(&answer[sent..]) {
                                    failed = Some("response_blocked");
                                    break;
                                }
                                // Hold back a suffix so phrases split across packets can be screened.
                                if let Some((end, _)) = answer.char_indices().rev().nth(32) {
                                    if end > sent {
                                        yield event("message.delta", &b.id, json!(&answer[sent..end]));
                                        sent = end;
                                    }
                                }
                            }
                            Ok(Chunk::Usage(v)) => {
                                let tokens = v["total_tokens"].as_i64().filter(|n| (0..=1_000_000_000).contains(n));
                                let cost = v["cost"].as_f64().filter(|n| (0.0..=100000.0).contains(n));
                                if record_usage(&s,&run.key,&u.0,&v,tokens,cost).await.is_err(){
                                    tracing::warn!("usage storage failed");
                                }
                                tracing::info!(?tokens, ?cost, "provider usage");
                                yield event(
                                    "usage.updated",
                                    &b.id,
                                    json!({"tokens":tokens,"cost":cost}),
                                );
                            }
                            Ok(Chunk::End) => {
                                if sent < answer.len() {
                                    yield event("message.delta", &b.id, json!(&answer[sent..]));
                                }
                                break;
                            }
                            Err(e) => {
                                failed = Some(e.1);
                                break;
                            }
                        }
                    }
                }
            }
        }
        if failed.is_none()
            && (answer.trim().is_empty() || finish(&s, &cid, &run, &answer).await.is_err())
        {
            failed = Some("incomplete")
        }
        if !danger{let _=query("UPDATE route_trace SET duration=$1,success=$2 WHERE attempt=$3").bind(now()-started).bind(i64::from(failed.is_none())).bind(&run.key).execute(&s.db).await;}
            tracing::info!(
                latency_ms = now() - started,
            bytes = answer.len(),
            success = failed.is_none(),
            "chat finished"
        );
        if let Some(code) = failed {
            yield event("message.failed", &b.id, json!(code));
        } else {
            yield event("message.completed", &b.id, json!(answer));
        }
    };
    Ok(Sse::new(stream)
        .keep_alive(KeepAlive::default())
        .into_response())
}

async fn record_usage(
    s: &App,
    key: &str,
    owner: &str,
    v: &Value,
    total: Option<i64>,
    cost: Option<f64>,
) -> Result<()> {
    let mut tx = s.db.begin().await?;
    let (a, b, old): (i64, i64, i64) =
        sqlx::query_as("SELECT incoming,outgoing,tokens FROM model_usage WHERE attempt=$1")
            .bind(key)
            .fetch_one(&mut *tx)
            .await?;
    let count = |field: &str| {
        v[field]
            .as_i64()
            .filter(|n| (0..=1_000_000_000).contains(n))
    };
    let split = count("prompt_tokens").zip(count("completion_tokens"));
    let tokens = total.or_else(|| split.map(|(i, o)| i + o)).unwrap_or(old);
    let estimate = split
        .filter(|(i, o)| a >= 0 && b >= 0 && i + o == tokens)
        .map(|(i, o)| (a * i + b * o + 500) / 1000)
        .unwrap_or(-1);
    let reported = cost.map(|c| (c * 1e9).round() as i64).unwrap_or(-1);
    query("UPDATE model_usage SET tokens=$1,reported=CASE WHEN CAST($2 AS BIGINT)>=0 THEN $2 ELSE reported END,estimated=CASE WHEN CAST($2 AS BIGINT)>=0 OR reported>=0 THEN -1 ELSE $3 END WHERE attempt=$4")
 .bind(tokens).bind(reported).bind(estimate).bind(key).execute(&mut *tx).await?;
    if tokens != old {
        query("UPDATE balances SET tokens=tokens+$1 WHERE owner=$2")
            .bind(tokens.max(0) - old.max(0))
            .bind(owner)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    Ok(())
}
