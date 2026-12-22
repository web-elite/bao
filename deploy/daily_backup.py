"""Private rolling snapshots of the default Docker SQLite database."""
import datetime
import os
import time
from pathlib import Path
from backup import snapshot


def rotate(source, directory, today):
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    daily = directory / ("bao-" + today.isoformat() + ".sqlite")
    if daily.exists():
        return
    snapshot(source, daily)
    for old in directory.glob("bao-????-??-??.sqlite"):
        try:
            date = datetime.date.fromisoformat(old.stem[4:])
        except ValueError:
            continue
        if (today - date).days >= 7 and old.is_file() and not old.is_symlink():
            old.unlink()


if __name__ == "__main__":
    os.umask(0o077)
    source = Path("/data/bao.sqlite")
    while True:
        if os.getenv("BAO_DAILY_BACKUP") != "true" or not os.getenv("DATABASE_URL", "").startswith("sqlite:///data/bao.sqlite?"):
            time.sleep(3600)
            continue
        if not source.exists():
            time.sleep(2)
            continue
        try:
            rotate(source, Path("/backups/daily"), datetime.datetime.now(datetime.timezone.utc).date())
        except Exception as error:
            print("BAO backup failed", type(error).__name__, flush=True)
            time.sleep(60)
        else:
            time.sleep(900)
