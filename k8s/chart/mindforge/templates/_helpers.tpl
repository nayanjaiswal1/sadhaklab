{{- define "mindforge.image" -}}
{{- $reg := .root.Values.image.registry -}}
{{- $o := index (.root.Values.image.overrides | default dict) .name -}}
{{- if $o }}{{ $o }}
{{- else -}}
{{- if $reg }}{{ $reg }}/{{ end }}mindforge-{{ .name }}:{{ .root.Values.image.tag }}
{{- end -}}
{{- end -}}

{{- define "mindforge.versionLabel" -}}
{{- .Values.build.version | default .Values.image.tag | toString | replace "+" "_" | trunc 63 | trimSuffix "_" | quote -}}
{{- end -}}

{{- define "mindforge.domain" -}}
{{- required "domain is required (set it in values-<env>.yaml or --set domain=...)" .Values.domain -}}
{{- end -}}

{{- define "mindforge.rollAnnotations" -}}
checksum/config: {{ include (print $.Template.BasePath "/configmap.yaml") . | sha256sum }}
checksum/secret: {{ .Values.secret.checksum | quote }}
{{- end -}}

{{- define "mindforge.secretRollAnnotations" -}}
checksum/secret: {{ .Values.secret.checksum | quote }}
{{- end -}}

{{- define "mindforge.datastoreCAVolume" -}}
- name: datastore-ca
  secret:
    secretName: datastore-ca
    items: [{ key: ca.crt, path: ca.crt }]
{{- end -}}
{{- define "mindforge.datastoreCAMount" -}}
- { name: datastore-ca, mountPath: /etc/mindforge-ca, readOnly: true }
{{- end -}}
{{- define "mindforge.datastoreCAEnv" -}}
- { name: SSL_CERT_DIR, value: /etc/mindforge-ca }
{{- end -}}

{{- define "mindforge.dropsRootSecurityContext" -}}
allowPrivilegeEscalation: false
capabilities:
  drop: ["ALL"]
  add: ["CHOWN", "DAC_OVERRIDE", "FOWNER", "SETGID", "SETUID"]
seccompProfile:
  type: RuntimeDefault
{{- end -}}

{{- define "mindforge.cpuRequest" -}}
{{- $root := index . 0 -}}
{{- printf "%dm" (div (mul (index . 1) $root.Values.cpuRequestPercent) 100) | quote -}}
{{- end -}}

{{- define "mindforge.previewDomain" -}}
labs.{{ include "mindforge.domain" . }}
{{- end -}}

{{- define "mindforge.publicDomain" -}}
{{- .Values.public.host | default (include "mindforge.domain" .) -}}
{{- end -}}
