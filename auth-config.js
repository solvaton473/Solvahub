/* Public client configuration only. Never put provider secrets, API keys or Apple private keys here. */
window.SolvaAuthConfig = Object.freeze({
  endpoint: "", // Example: https://nyc.cloud.appwrite.io/v1
  projectId: "",
  providers: Object.freeze({ google: false, apple: false })
});
