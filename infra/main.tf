terraform {
  required_providers {
    supabase = {
      source  = "supabase-community/supabase"
      version = "~> 0.11"
    }
  }
}

provider "supabase" {
  token = var.supabase_access_token
  project_id = var.supabase_project_id
}

variable "supabase_access_token" {}
variable "supabase_project_id" {}
variable "wati_secret" {}
variable "openai_api_key" {}

resource "supabase_function" "wati_webhook" {
  name = "wati-webhook"
  verify_jwt = false
  import = "../edge-functions/wati-webhook"
  env = {
    WATI_WEBHOOK_SECRET = var.wati_secret
    OPENAI_API_KEY = var.openai_api_key
  }
}

resource "supabase_function" "rag_reply" {
  name = "rag-reply"
  verify_jwt = false
  import = "../edge-functions/rag-reply"
  env = {
    OPENAI_API_KEY = var.openai_api_key
  }
}
