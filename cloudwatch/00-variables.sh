#!/usr/bin/env bash
# =============================================================================
#  Variables comunes de los scripts de AWS (se cargan con: source 00-variables.sh)
#  Ejecutar en la EC2 (tiene LabInstanceProfile) o en CloudShell del Learner Lab.
#  NO hay llaves de acceso en el repositorio: se usan las credenciales del rol.
# =============================================================================
export AWS_REGION="${AWS_REGION:-us-east-1}"
export AWS_DEFAULT_REGION="$AWS_REGION"

# Log Group centralizado (mismo nombre que en amazon-cloudwatch-agent.jsonc)
export LOG_GROUP="/andysmotors/plataformas"
# Namespace de las métricas personalizadas de negocio
export NS="AndysMotors"
# Tópico SNS de soporte
export SNS_TOPIC_NAME="andys-soporte-incidentes"
# Correo que recibe las alarmas. Se pasa por variable de entorno para no
# publicar un correo personal en el repositorio:  export EMAIL_SOPORTE=tu@correo
export EMAIL_SOPORTE="${EMAIL_SOPORTE:?Define EMAIL_SOPORTE=tu-correo antes de ejecutar}"
# Nombre del dashboard unificado de CloudWatch
export CW_DASHBOARD="AndysMotors-Incidente-Unificado"

# --- Taxonomía FinOps (ver finops/etiquetado.md) -----------------------------
# Mismas claves en TODOS los recursos para poder agrupar costos por cada una.
export TAG_PROYECTO="andys-motors"
export TAG_AMBIENTE="produccion-simulada"
export TAG_CENTRO_COSTO="TI-Observabilidad"
export TAG_RESPONSABLE="${TAG_RESPONSABLE:-hernan.torres}"
export TAG_EVALUACION="EFT-ADY1103"

# Formatos que piden las distintas APIs de AWS para las mismas etiquetas:
#   tags_kv  Key=..,Value=..   (CloudWatch alarms, SNS, EC2)
#   tags_map k=v,k=v           (CloudWatch Logs)
tags_kv() {   # $1 = Componente, $2 = Criticidad
  echo "Key=Proyecto,Value=$TAG_PROYECTO Key=Ambiente,Value=$TAG_AMBIENTE" \
       "Key=CentroCosto,Value=$TAG_CENTRO_COSTO Key=Responsable,Value=$TAG_RESPONSABLE" \
       "Key=Componente,Value=$1 Key=Criticidad,Value=$2 Key=Evaluacion,Value=$TAG_EVALUACION"
}
tags_map() {
  echo "Proyecto=$TAG_PROYECTO,Ambiente=$TAG_AMBIENTE,CentroCosto=$TAG_CENTRO_COSTO,Responsable=$TAG_RESPONSABLE,Componente=$1,Criticidad=$2,Evaluacion=$TAG_EVALUACION"
}
export ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
