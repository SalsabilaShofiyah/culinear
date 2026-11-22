# Image PocketBase untuk amd64 (laptop/VM) dan arm64 (STB)
FROM alpine:3.22
ARG PB_VERSION=0.40.5
ARG TARGETARCH
ARG PB_URL=https://github.com/pocketbase/pocketbase/releases/download
# nama folder di pocketbase/migrations/ : katalog, account, atau review
ARG SERVICE

RUN apk add --no-cache ca-certificates wget unzip \
 && wget -q -O /tmp/pb.zip \
    "${PB_URL}/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" \
 && unzip /tmp/pb.zip pocketbase -d /usr/local/bin \
 && rm /tmp/pb.zip

COPY migrations/${SERVICE}/ /pb_migrations/
COPY start.sh /start.sh
RUN chmod +x /start.sh

EXPOSE 8090
CMD ["/start.sh"]
