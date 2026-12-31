// Runtime settings, read before the app starts (NR-242). Replaced per environment without a
// rebuild (in Kubernetes: a ConfigMap mounted over this file). Empty = use the build defaults.
//   useBff: true | false  — send page reads through the BFF (/bff/graphql) instead of search-api
window.__SEARCHX_CONFIG__ = {};
