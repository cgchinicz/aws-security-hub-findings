export const environment = {
  production: false,
  apiUrl: 'https://{{API_GATEWAY_ID}}.execute-api.us-east-1.amazonaws.com/prod',
  sechubApiKey: '{{SECHUB_API_KEY}}',
  cognito: {
    clientId: '4a2vb2k79v0niig5o1vj6vev00',
    domain: 'https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com',
    redirectUri: 'https://aws.sechub.findings.chinicz.com/callback',
    scopes: 'aws.cognito.signin.user.admin email openid phone profile',
    tokenEndpoint: 'https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com/oauth2/token',
    authEndpoint: 'https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com/login'
  }
};