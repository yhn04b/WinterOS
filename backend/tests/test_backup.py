from fastapi.testclient import TestClient
from backend.app.main import app


def test_backup(tmp_path, monkeypatch):
    monkeypatch.setenv("WINTER_DATA_DIR",str(tmp_path))
    with TestClient(app) as client:
        url="/api/v1/backup"
        files={"file": ("test.zip",client.get(url).content)}
        result=client.post(url+"/validate",files=files)
        assert result.status_code==200,result.text
        data={"sha256":result.json()["sha256"],"confirm":"RESTORE"}
        assert client.post(url+"/restore",files=files,data=data,headers={"Origin":"https://evil.example"}).status_code==403
        assert client.post(url+"/restore",files=files,data=data).json()==result.json()
