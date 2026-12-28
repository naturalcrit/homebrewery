# Configuration

Homebrewery reads its settings with [nconf](https://github.com/indexzero/nconf)
in `server/config.js`. For each setting it uses the first source that has it:

1. Command-line arguments, such as `--web_port=8080`.
2. Environment variables. Names are lower-cased first, so `MONGODB_URI` sets
   `mongodb_uri`. A setting whose name has capital letters, such as
   `publicUrl` or `REPORT_DELAY`, can't be set this way.
3. `config/<NODE_ENV>.json`, for example `config/local.json` when
   `NODE_ENV=local`, or `config/docker.json` when `NODE_ENV=docker`.
4. `config/dev.json`.
5. `config/default.json`, which is in the repository.

Only `config/default.json` is in the repository. Create the other files
yourself in the `config/` folder; each holds a JSON object with the settings
you want to change, and any setting you leave out falls back to the next
source in the list.

A small `config/local.json` for running on your own machine:

```json
{
  "host": "localhost:8000",
  "web_port": 8000,
  "mongodb_uri": "mongodb://127.0.0.1/homebrewery"
}
```

## Settings

### Server and environment

| Setting | Default | What it does |
| --- | --- | --- |
| `node_env` | not set | Usually comes from the `NODE_ENV` environment variable. It picks the `config/<NODE_ENV>.json` file, and with `production` the server sends the built page from `build/index.html`. With `local` or `docker`, requests are not redirected to HTTPS. With `test`, the database check is skipped. The value is also passed to the page as `environment`. |
| `local_environments` | `["docker", "local"]` | The `node_env` values treated as a local install. In these, requests from local network addresses (`localhost`, `127.0.0.1`, `10.x`, `192.168.x`, `172.16.x` to `172.31.x`) pass the CORS check, images under `/staticImages` can be requested directly, and MongoDB indexes are built automatically. |
| `web_port` | `8000` | The port the server listens on. The `PORT` environment variable takes priority; without either, the port is `3000`. |
| `host` | `homebrewery.local.naturalcrit.com:8000` | The host name (and port) of this install. The host name, over `http` and `https`, is allowed by the CORS check. |
| `publicUrl` | `https://homebrewery.naturalcrit.com` | The public address of this install. It is allowed by the CORS check and is used for the thumbnail image in link previews. |
| `secret` | `secret` | The key used to sign and read the `nc_session` login cookie. Change it on any install other people can reach. |
| `development_style` | `false` | When `true`, the page shows the background used for test deployments, labelled `Local`. |
| `heroku_app_name` | not set | The name of a Heroku deployment. When set, the page shows the deployment background labelled with this name. |

### Database

| Setting | Default | What it does |
| --- | --- | --- |
| `mongodb_uri` | not set | The MongoDB connection string. |
| `mongolab_uri` | not set | Used when `mongodb_uri` is not set. |

Without either, the server connects to `mongodb://127.0.0.1/homebrewery`.

### Images and fonts

| Setting | Default | What it does |
| --- | --- | --- |
| `hb_images` | `null` | A folder to serve at `/staticImages`. When it is not set or does not exist, the `staticImages` folder in the repository is used. |
| `hb_fonts` | `null` | A folder to serve at `/staticFonts`. When it is not set or does not exist, the `staticFonts` folder in the repository is used. |

### Google Drive

Google Drive storage for brews is available only when `service_account` is
set. Without it, the server prints a warning at start-up.

| Setting | Default | What it does |
| --- | --- | --- |
| `service_account` | not set | The Google service account key, as a JSON object or as a JSON string. |
| `google_api_key` | not set | An API key used for Google Drive requests when no service account is set. |
| `google_client_id` | not set | The OAuth client ID used to act on a user's own Google Drive. |
| `google_client_secret` | not set | The OAuth client secret that goes with `google_client_id`. |

### Access tokens

These are used when the server signs an access token for an account.

| Setting | Default | What it does |
| --- | --- | --- |
| `authentication_token_secret` | not set | The key that signs the token. |
| `authentication_token_issuer` | not set | Written into the token as the service that issued it. |
| `authentication_token_audience` | not set | Written into the token as the service it is meant for. |

### Event stream

| Setting | Default | What it does |
| --- | --- | --- |
| `REPORT_DELAY` | `1800000` (30 minutes) | How often, in milliseconds, the subscriber count is logged when `showStreamSubscriberCount` is on. |
| `HEARTBEAT_DELAY` | `20000` (20 seconds) | How often, in milliseconds, the event stream sends a heartbeat to its subscribers. |
| `showStreamEvents` | not set | When true, logs each event-stream event, for debugging. |
| `showStreamSubscriberCount` | not set | When true, logs the number of event-stream subscribers, for debugging. |

### Other keys in `default.json`

`naturalcrit_url` and `enablev4` are in `config/default.json`, but the
current server code does not read them.

When you add a setting to the code, add it here too.
