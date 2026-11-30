FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /tool
COPY indexer.py test_indexer.py ./
ENTRYPOINT ["python", "/tool/indexer.py"]
