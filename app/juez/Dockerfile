FROM ubuntu:24.04
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 python3-seccomp nodejs openjdk-21-jdk-headless php8.3-cli php8.3-mbstring \
  && rm -rf /var/lib/apt/lists/* \
  && find / -xdev -type f -perm /6000 -exec chmod a-s {} + \
  && useradd --uid 10777 --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin juez \
  && mkdir -m 0700 /trabajo && chown juez:juez /trabajo
COPY publico/ /usr/local/lib/juez/
COPY src/ /opt/juez/
RUN chmod -R a=rX /opt/juez /usr/local/lib/juez
WORKDIR /opt/juez
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 LANG=C.UTF-8
USER 10777:10777
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=4s --start-period=20s --retries=3 \
  CMD ["python3", "-I", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:4000/salud', timeout=3)"]
CMD ["python3", "servidor.py"]
