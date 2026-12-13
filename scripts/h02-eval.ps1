param([string]$Base = "http://127.0.0.1:3017", [switch]$DryRun)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
if ($DryRun) { node scripts/h02-eval.mjs --base $Base --dry-run }
else { node scripts/h02-eval.mjs --base $Base }
