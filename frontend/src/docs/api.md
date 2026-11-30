---
title: API
icon: i-lucide-code
order: 5
description: Use TransAct from scripts with an API key.
---

Everything you can do in TransAct is also available through its REST API, for example to download data from a script.

## Getting started

1. Create an API key under [Profile → API keys](/profile/api-keys). Give it a name and an expiration; copy the key, it is shown only once.
2. Send it in the `Authorization` header of every request:

```sh
curl -H "Authorization: Bearer <your API key>" {{apiBaseUrl}}users/me
```

A key acts as you, with your permissions. Revoke it on the same page when you no longer need it.

## API documentation

All endpoints are described in the [API documentation]({{apiBaseUrl}}docs). To try requests there, click **Authorize** and paste your key.
