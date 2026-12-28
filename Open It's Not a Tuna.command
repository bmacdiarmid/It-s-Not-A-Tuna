#!/bin/bash
# Starts a small local web server for It's Not a Tuna and opens it in your browser.
# The microphone only works on localhost or https, which is why this is needed.
cd "$(dirname "$0")"
PORT=8790
if ! lsof -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  # Like "python3 -m http.server", but tells the browser to check for new files every time.
  /usr/bin/python3 -c '
import http.server, functools, sys
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()
http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()
' $PORT >/dev/null 2>&1 &
  sleep 0.7
fi
open "http://localhost:$PORT/"
echo "It's Not a Tuna is running at http://localhost:$PORT"
echo "Leave this window open while you tune. Close it to stop."
wait
