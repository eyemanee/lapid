#!/usr/bin/env bash
# Crée la clé de signature de Lapid pour Google Play et affiche les deux secrets à coller dans GitHub.
# À lancer une seule fois, dans Google Cloud Shell, macOS, Linux ou Git Bash.
set -euo pipefail

if ! command -v keytool >/dev/null; then
  echo "Java est absent. Utilise https://shell.cloud.google.com ou installe un JDK."
  exit 1
fi
if [ -e lapid-upload.jks ]; then
  echo "lapid-upload.jks existe déjà ici : je n'y touche pas."
  exit 1
fi

PASS=$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')
export PASS
keytool -genkeypair -keystore lapid-upload.jks -storetype PKCS12 -alias lapid \
  -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Lapid" \
  -storepass:env PASS -keypass:env PASS

echo
echo "===== Secret 1 : LAPID_KEYSTORE_PASSWORD ====="
echo "$PASS"
echo
echo "===== Secret 2 : LAPID_KEYSTORE_BASE64 ====="
base64 < lapid-upload.jks | tr -d '\n'
echo
echo
echo "Garde le fichier lapid-upload.jks et le mot de passe dans un endroit sûr et privé."
echo "Ne les envoie à personne et ne les mets jamais dans le dépôt."
