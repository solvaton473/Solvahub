/* Public client configuration only. Never put provider secrets, API keys or Apple private keys here. */
window.SolvaAuthConfig = Object.freeze({
  endpoint: "https://nyc.cloud.appwrite.io/v1", // Example: https://nyc.cloud.appwrite.io/v1
  projectId: "6b1a6469003416d51f15",
  providers: Object.freeze({ google: false, apple: false })
});
