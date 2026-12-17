FROM eclipse-temurin:25-jdk AS build
WORKDIR /app
COPY gradlew settings.gradle.kts build.gradle.kts ./
COPY gradle gradle
RUN ./gradlew --no-daemon dependencies > /dev/null
COPY src src
RUN ./gradlew --no-daemon bootJar -x test

FROM eclipse-temurin:25-jre
RUN printf 'Acquire::Retries "5";\n' > /etc/apt/apt.conf.d/80-retries \
 && apt-get update \
 && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/*
RUN groupadd --system --gid 10001 teachdash \
 && useradd --system --no-create-home --uid 10001 --gid 10001 teachdash \
 && mkdir -p /data/media \
 && chown teachdash:teachdash /data/media
WORKDIR /app
COPY --from=build /app/build/libs/*.jar app.jar
USER teachdash
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
