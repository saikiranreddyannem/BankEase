FROM node:24-alpine AS ui
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY backend/ .
COPY --from=ui /ui/dist src/main/resources/static
RUN mvn -B -ntp package

FROM eclipse-temurin:21-jre
COPY --from=build /app/target/bankease-1.0.0.jar /app.jar
USER 10001
EXPOSE 8091
ENTRYPOINT ["java","-jar","/app.jar"]