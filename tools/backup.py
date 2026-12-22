"""Online SQLite snapshot or restore to a fresh path. Requires Python 3.9+."""

import argparse
import os
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path


def snapshot(source: Path, destination: Path):
    uri = source.resolve(strict=True).as_uri() + "?mode=ro"
    fd, filename = tempfile.mkstemp(dir=destination.parent, prefix=".bao-")
    os.close(fd)
    try:
        with closing(sqlite3.connect(uri, uri=True)) as db, closing(
            sqlite3.connect(filename)
        ) as copy:
            db.backup(copy, pages=256)
            copy.execute("SELECT id FROM accounts LIMIT 0")
            if copy.execute("SELECT 1 FROM sqlite_master WHERE name='temporary_chats'").fetchone():
                copy.execute("PRAGMA foreign_keys=ON")
                copy.execute("PRAGMA secure_delete=ON")
                copy.execute("DELETE FROM conversations WHERE id IN (SELECT chat FROM temporary_chats)")
                copy.commit()
            if copy.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                raise ValueError("SQLite integrity check failed")
            if copy.execute("PRAGMA foreign_key_check").fetchone():
                raise ValueError("SQLite foreign key check failed")
        # Publish only a verified file and never overwrite an existing database.
        os.link(filename, destination)
    finally:
        Path(filename).unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    snapshot(args.source, args.destination)
