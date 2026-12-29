FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN --mount=type=cache,id=otklik-maven-v2,target=/root/.m2/repository,sharing=locked MAVEN_OPTS="-Xmx512m -XX:ActiveProcessorCount=2" mvn -B -ntp -DskipTests package

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN apk add --no-cache fontconfig ttf-dejavu
RUN addgroup -S app && adduser -S app -G app
COPY --from=build /app/target/*.jar app.jar
COPY demo ./demo
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
