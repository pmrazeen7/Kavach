"""Test configuration.

The tests post fake incidents, register fake devices and run evaluations. Point them at a throwaway
database so they can never add test rows to the real one (data/netrika.db).

This must run before anything imports database.session, which reads DATABASE_URL at import time.
"""

import atexit
import os
import shutil
import tempfile

_tmp_dir = tempfile.mkdtemp(prefix="kavach-tests-")
os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(_tmp_dir, "test.db").replace("\\", "/")
atexit.register(shutil.rmtree, _tmp_dir, ignore_errors=True)
