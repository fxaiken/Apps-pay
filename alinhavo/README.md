# Alinhavo

App Android para desenhar roupa em 3D, fotografar as peças, criar uma marca e gerir pedidos. É independente da loja NIGHTRAID que está neste repositório.

## O que está onde

- `web/`: a app (React + three.js). As peças 3D, os modelos e as formas são originais, sem ficheiros de terceiros.
- `models/`: faz as peças 3D. Cada molde de `web/src/garments.ts` é cosido, vestido num manequim e largado à gravidade; o resultado vai para `web/public/models/*.bin`. Se mudares um molde, corre `models/bake.sh <id>` (sem id refaz as 34, cerca de 2 minutos) e depois `npm run thumbs`.
- `android/`: a aplicação Android que leva a app dentro do APK e trata de guardar, partilhar e receber ficheiros.

## Compilar

Precisas de Node 22+, JDK 17+, Gradle 8.13+ e Android SDK 36.

```sh
cd web && npm ci && npm run build
cd ../android && gradle assembleRelease bundleRelease
```

O APK fica em `android/app/build/outputs/apk/release/` e o AAB para a Play Store em `outputs/bundle/release/`.

Para assinar, cria `android/keystore.properties` (nunca vai para o git):

```
storeFile=alinhavo.jks
storePassword=...
keyAlias=alinhavo
```

Guarda bem a chave: sem ela não consegues publicar atualizações. Sobe `versionCode` em `android/app/build.gradle` a cada versão.

## Testar

`npm run build && npm test` percorre a app num telemóvel simulado (precisa do Playwright). `npm test -- ai` corre só um percurso: `design`, `sell`, `photo` ou `ai`. Se mudares peças, modelos ou efeitos, corre `npm run thumbs` para refazer as miniaturas.

## Mudar o nome

O nome aparece em `android/app/src/main/res/values/values.xml` e na classe `wordmark` de `web/src/App.tsx`. O identificador `app.alinhavo.studio` não pode mudar depois de publicado na Play Store.

## Inteligência artificial

As imagens e os vídeos com IA usam a API Gemini da Google com a chave que cada pessoa cola nas Definições. A chave fica no telemóvel e não entra nas cópias de segurança.
