import socket
import subprocess as sp
import sys
from pathlib import Path

sp.run(
    [sys.executable, "-B", "-m", "unittest", "discover", "-s", "backend"], check=True
)
sys.path.insert(0, str(Path.cwd()))
from backend.server import Handler, ThreadingHTTPServer


class Test(Handler):
    def do_GET(self):
        if self.path != "/check":
            return super().do_GET()
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write(
            b"""<iframe src="/" onload="let w=this.contentWindow,d=w.document,b=d.getElementById('ping'),r=d.getElementById('result');b.click();let t=setInterval(()=>{if(r.textContent.trim()==='OK'){clearInterval(t);w.fetch=async()=>{throw Error()};b.click();setTimeout(()=>{if(r.textContent.trim()==='ERROR')document.title='PASS'},100)}},50)"></iframe>"""
        )


with ThreadingHTTPServer(("127.0.0.1", 0), Test, bind_and_activate=False) as s:
    s.socket.close()
    s.socket = socket.socket(fileno=0)
    s.server_address = s.socket.getsockname()
    print("ready", flush=True)
    s.serve_forever()
