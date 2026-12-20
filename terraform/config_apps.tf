locals {
  # Terraform で管理するアプリ。キーは Worker 名（= apps/<name> のディレクトリ名、cloudflare.config.ts または void.config.ts の name）。
  #
  # - secrets: Worker の Secret の名前。値は var.secrets
  # - build_variables: Build variables の名前。値は var.build_variables（cloudflare.config.ts / void.config.ts が本番ビルドで読む）
  # - build_token_uuid: ビルドがデプロイに使うトークン。ダッシュボードで作られたものが 2 種類ある
  # - build_caching_enabled: アプリごとにばらついている。揃えるのは別の変更で行う
  # - trigger_uuid: 取り込んだ既存のトリガー（imports.tf が使う）
  #
  # コード・D1・assets・平文の変数（vars）は cloudflare.config.ts / void.config.ts で持つ。Terraform は触らない。
  apps = {
    "account-book" = {
      secrets               = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID"]
      build_token_uuid      = local.build_tokens.workers_builds_20260704
      build_caching_enabled = false
      trigger_uuid          = "055d9483-85f7-4da4-8a06-4e616ec974a7"
    }
    "asset-log" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID"]
      build_token_uuid      = local.build_tokens.cloudflare_apps
      build_caching_enabled = true
    }
    "dev-toolbox" = {
      secrets               = []
      build_variables       = ["APP_HOSTNAME"]
      build_token_uuid      = local.build_tokens.workers_builds_20260704
      build_caching_enabled = false
      trigger_uuid          = "ec3367cd-31ef-4a31-b260-400532e66b17"
    }
    "exam-lab" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME"]
      build_token_uuid      = local.build_tokens.cloudflare_apps
      build_caching_enabled = false
      trigger_uuid          = "ba910802-7cb2-4d5a-b18c-aa1b1ce0e4c3"
    }
    "family-tree" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID"]
      build_token_uuid      = local.build_tokens.cloudflare_apps
      build_caching_enabled = true
    }
    "flash-english" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID"]
      build_token_uuid      = local.build_tokens.cloudflare_apps
      build_caching_enabled = true
    }
    "games" = {
      secrets               = []
      build_variables       = []
      build_token_uuid      = local.build_tokens.cloudflare_apps
      build_caching_enabled = true
      trigger_uuid          = "19414edd-21ee-41ce-8d08-75cb0042eef1"
    }
    "kcalog" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID"]
      build_token_uuid      = local.build_tokens.cloudflare_apps
      build_caching_enabled = true
      trigger_uuid          = "7a581eb6-3106-4394-9250-89c92c33284d"
    }
    "lifelog" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID"]
      build_token_uuid      = local.build_tokens.cloudflare_apps
      build_caching_enabled = true
      trigger_uuid          = "b3b92fac-3875-442f-9ad2-2afa842c2d36"
    }
    "liftlog" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID"]
      build_token_uuid      = local.build_tokens.cloudflare_apps
      build_caching_enabled = true
      trigger_uuid          = "c0fe05e8-450f-4d60-84b8-53d514df336c"
    }
    "number-logic" = {
      secrets               = []
      build_variables       = ["APP_HOSTNAME"]
      build_token_uuid      = local.build_tokens.workers_builds_20260704
      build_caching_enabled = false
      trigger_uuid          = "ea99bbbb-1856-484b-a047-61ce65873924"
    }
    "planning-porker" = {
      secrets               = []
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID"]
      build_token_uuid      = local.build_tokens.workers_builds_20260704
      build_caching_enabled = false
      trigger_uuid          = "d0b6941d-f4bd-4df2-8d49-f31b88ff64e4"
    }
    "price-tracker" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID", "NEXT_PUBLIC_IMAGES_BASE_URL"]
      build_token_uuid      = local.build_tokens.workers_builds_20260704
      build_caching_enabled = false
      trigger_uuid          = "629e0ed6-e5e5-426c-bb7d-2f30b36bdf21"
    }
    "sakelog" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID", "NEXT_PUBLIC_PHOTOS_BASE_URL"]
      build_token_uuid      = local.build_tokens.cloudflare_apps
      build_caching_enabled = false
      trigger_uuid          = "5edf5d60-1198-4191-8ded-b70d2eef0b6b"
    }
    "spec-compare" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID", "NEXT_PUBLIC_IMAGES_BASE_URL"]
      build_token_uuid      = local.build_tokens.cloudflare_apps
      build_caching_enabled = true
    }
    "tabilog" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID", "NEXT_PUBLIC_PHOTOS_BASE_URL"]
      build_token_uuid      = local.build_tokens.workers_builds_20260704
      build_caching_enabled = false
      trigger_uuid          = "903b588a-39ae-4906-b77f-1ab6fc9c7f76"
    }
    "todo" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID"]
      build_token_uuid      = local.build_tokens.cloudflare_apps
      build_caching_enabled = true
    }
    "warikan" = {
      # 管理画面（/admin）のログインだけに使う。グループの画面はログイン不要のまま
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID"]
      build_token_uuid      = local.build_tokens.workers_builds_20260704
      build_caching_enabled = false
      trigger_uuid          = "a185469d-85f8-472a-ad89-f5c5dccda63d"
    }
    "wifi-monitor" = {
      secrets               = local.google_login_secrets
      build_variables       = ["APP_HOSTNAME", "D1_DATABASE_ID"]
      build_token_uuid      = local.build_tokens.cloudflare_apps
      build_caching_enabled = true
    }
    "wordle" = {
      secrets               = []
      build_variables       = ["APP_HOSTNAME"]
      build_token_uuid      = local.build_tokens.workers_builds_20260704
      build_caching_enabled = false
      trigger_uuid          = "bb62f926-fd54-4fc9-9339-559417d1fc73"
    }
  }

  # アプリの D1。キーはアプリ名、値はデータベース名（cloudflare.config.ts / void.config.ts の D1 の name）。
  # 載せていないアプリの D1 は手で作ったもので、一部は cloud-management の cloudflare/ が持っている。
  # ここに載せる D1 の ID は Build variables の D1_DATABASE_ID と同じものを指す（imports.tf）。
  d1_databases = {
    "asset-log"    = "asset-log-db"
    "family-tree"  = "family-tree-db"
    "spec-compare" = "spec-compare-db"
    "todo"         = "todo-db"
    "wifi-monitor" = "wifi-monitor-db"
  }

  # アプリの R2。キーはアプリ名。location は作成後に変えられず、変えると作り直しになるので実態を書く。
  # 画像は Build variables の NEXT_PUBLIC_IMAGES_BASE_URL のホスト名をカスタムドメインにして CDN から直に配る。
  # 載せていないアプリ（price-tracker など）の R2 は cloud-management の cloudflare/ が持っている。
  #
  # 画像をキャッシュに乗せるルールはゾーンに 1 つしか持てず、cloud-management が持っている。
  # ここにバケットを足したら、cloud-management の cloudflare/config_workers.tf にもホスト名を足す。
  #
  # public = false のバケットはカスタムドメインを付けず、Worker が認証してから返す（account-book のレシートなど）。
  r2_buckets = {
    # 名前に -apac が付くのは、wrangler のデプロイが同名のバケットを先に WNAM で自動作成してしまったため。
    # location は同じ名前で最初に作ったときのものが使われ、消して作り直しても変わらない
    "account-book" = { name = "account-book-receipts-apac", location = "APAC", public = false }
    "spec-compare" = { name = "spec-compare-images", location = "APAC", public = true }
    # 添付（画像・PDF）。仕事の資料が入りうるので公開しない
    "todo" = { name = "todo-attachments", location = "APAC", public = false }
  }

  # Worker のカスタムドメインを Terraform で付けるアプリ。ホスト名は Build variables の APP_HOSTNAME。
  #
  # Terraform で新しく作る Worker は、ここに足す。Void の最初のデプロイは、新しい版がカスタムドメイン経由で
  # /__void/ready に答えるのを確かめてから routes（ドメイン）を付ける。ドメインがまだ無いとその確認が
  # できず、毎回止まる（apps/todo で踏んだ）。apply の時点で付けておけば、最初のビルドがそのまま通る。
  # 付けた後も Void は同じドメインを routes として持ち続ける（void.config.ts の routes と揃える）。
  #
  # 載せていないアプリは、ドメインをダッシュボードか Void の過去のデプロイで付けたもの。触らない。
  custom_domain_apps = toset(["asset-log", "todo"])

  # Google ログインのアプリ（apps/kcalog を雛形にしたもの）が持つ Secret。
  # 中身は各アプリの cloudflare.config.ts の env（Void のアプリは src/env.ts）を参照。
  google_login_secrets = ["ALLOWED_EMAILS", "AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET", "AUTH_SECRET"]

  # Workers Builds のビルドトークン（ダッシュボードの Settings > Builds > API token）。
  build_tokens = {
    cloudflare_apps         = "791de442-6f22-43db-b26e-9fecef98af37" # cloudflare-apps build token
    workers_builds_20260704 = "2db53fd3-99bf-4a04-b720-80f1fb607f31" # Workers Builds - 2026-07-04 22:39
  }

  # 全アプリで同じ Workers Builds の設定。ルートの README の「デプロイ」の表と揃える。
  builds = {
    # GitHub の a2ito/cloudflare-apps への接続（Cloudflare の GitHub App）
    repo_connection_uuid = "a15901b6-8d2a-422b-9354-11736a567e45"
    build_command        = "npm run cf:build"
    # D1 のマイグレーションは cf:deploy の中で流す。アプリごとに変えない（ルートの README の「スキーマ変更」）
    deploy_command = "npm run cf:deploy"
    # non-production branch builds は作らない（PR の検証は GitHub Actions が行う）
    branch_includes = ["main"]
  }
}
