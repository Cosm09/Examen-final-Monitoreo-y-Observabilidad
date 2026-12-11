#!/usr/bin/env bash
# =============================================================================
#  AC-6: etiqueta la instancia EC2 Y sus recursos secundarios (volúmenes EBS,
#  interfaces de red y grupo de seguridad). Los secundarios suelen olvidarse y
#  entonces el costo del disco queda "sin dueño" en Cost Explorer.
#  Uso: INSTANCE_ID=i-0abc... ./05-etiquetar-ec2.sh  (o se detecta en la EC2)
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")" && source ./00-variables.sh

if [[ -z "${INSTANCE_ID:-}" ]]; then
  TOKEN=$(curl -s -X PUT http://169.254.169.254/latest/api/token -H "X-aws-ec2-metadata-token-ttl-seconds: 60")
  INSTANCE_ID=$(curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/instance-id)
fi

VOLS=$(aws ec2 describe-instances --instance-ids "$INSTANCE_ID" \
  --query 'Reservations[0].Instances[0].BlockDeviceMappings[].Ebs.VolumeId' --output text)
ENIS=$(aws ec2 describe-instances --instance-ids "$INSTANCE_ID" \
  --query 'Reservations[0].Instances[0].NetworkInterfaces[].NetworkInterfaceId' --output text)
SGS=$(aws ec2 describe-instances --instance-ids "$INSTANCE_ID" \
  --query 'Reservations[0].Instances[0].SecurityGroups[].GroupId' --output text)

# La instancia aloja APLICACIÓN + OBSERVABILIDAD: el componente lo dice.
# En producción, con instancia de monitoreo dedicada, cada una tendría el suyo.
aws ec2 create-tags --resources "$INSTANCE_ID" $VOLS $ENIS $SGS \
  --tags $(tags_kv aplicacion-y-observabilidad alta) Key=Name,Value=andys-motors-eft

echo "Etiquetados: instancia $INSTANCE_ID, volúmenes: $VOLS, ENI: $ENIS, SG: $SGS"
aws ec2 describe-tags --filters "Name=resource-id,Values=$INSTANCE_ID" --output table
