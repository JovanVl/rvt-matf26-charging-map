# Projekat: EV punjači u Srbiji

Web aplikacija koja prikazuje punjače za električna vozila u Srbiji. Podaci se preuzimaju sa javnog servisa [Open Charge Map](https://openchargemap.org) (OCM). Aplikacija se pokreće lokalno, na emulatoru **[MiniStack](https://github.com/ministackorg/ministack)**,

![Izgled web aplikacije](docs/web_app.png)
![Arhitektura projekta](docs/architecture.png)

## Sadržaj repozitorijuma

```
├── bin/          pomoćne skripte: node, npm i sls se pokreću u Docker-u
├── docs/         šema arhitekture i primer odgovora OCM API-ja (ocm-primer.json)
├── functions/    kod Lambda funkcija (Python)
├── scripts/      skripta za postavljanje stranice u S3 bucket (npm run upload)
├── web/          web stranica (HTML, CSS, JavaScript)
├── serverless.yml       opis svega što se deployuje: Lambde, tabela, bucket, dozvole
├── docker-compose.yml   MiniStack (localhost:4566) i StackDeck (localhost:4577)
├── package.json         Serverless Framework i npm skripte
├── run.sh               automatsko pokretanje aplikacije
└── .env                 lokalni OCM API ključ (ne nalazi se u Git-u)
```


## Šta vam treba

- **Docker** sa Compose v2 (`docker compose version` treba da radi)
  - macOS / Windows: [Docker Desktop](https://www.docker.com/products/docker-desktop/)
  - Linux: Docker Engine i paket `docker-compose-plugin`
- **Chrome ili Firefox**. Adrese tipa `*.localhost` (stranica i API) Safari ne otvara.
- **OCM API ključ** (besplatan, vidi dole)

Node.js, npm, Python, AWS CLI i AWS nalog **ne trebaju**: sve radi u kontejnerima.

## Pokretanje

### Automatsko pokretanje

Ako Docker na Linuxu zahteva administratorska prava, pokretanje iz terminala je:

```sh
./run.sh
```

### Ručno pokretanje

1. **Pokrenite MiniStack i StackDeck:**

   ```sh
   docker compose up -d
   ```

2. **Instalirajte npm pakete** (Serverless Framework i plugin za MiniStack):

   ```sh
   ./bin/npm install
   ```

3. **Deploy:**

   ```sh
   ./bin/npm run deploy
   ```

4. **Preuzmite početne podatke sa Open Charge Map:**

   ```sh
   ./bin/npm run invoke -- syncChargers
   ```

5. **Postavite web stranicu u S3 bucket:**

   ```sh
   ./bin/npm run upload
   ```