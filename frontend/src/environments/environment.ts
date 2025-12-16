export const environment = {
  production: false,
  apiUrl: 'https://{{API_GATEWAY_ID}}.execute-api.us-east-1.amazonaws.com/prod',
  cognito: {
    clientId: '4a2vb2k79v0niig5o1vj6vev00',
    clientSecret: 'pi2fdoi95ffdft42b6n6nqbvv0v7mv3mjluo40996b18oac4lu6p',
    userPoolId: 'us-east-1_4QCl4RqHO',
    domain: 'https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com',
    redirectUri: 'https://aws.sechub.findings.chinicz.com/callback',
    scopes: 'aws.cognito.signin.user.admin email openid phone profile',
    tokenEndpoint: 'https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com/oauth2/token',
    authEndpoint: 'https://us-east-14qcl4rqho.auth.us-east-1.amazoncognito.com/login'
  }
};