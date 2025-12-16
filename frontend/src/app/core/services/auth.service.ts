import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface CognitoTokens {
  id_token: string;
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
}

export interface CognitoConfig {
  clientId: string;
  clientSecret: string;
  userPoolId: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly STORAGE_KEY = 'security_hub_tokens';
  private readonly authStateSubject = new BehaviorSubject<boolean>(this.hasValidTokens());
  
  public readonly authState$ = this.authStateSubject.asObservable();
  
  // Use embedded Cognito configuration from environment
  private readonly cognitoConfig: CognitoConfig = {
    clientId: environment.cognito.clientId,
    clientSecret: environment.cognito.clientSecret,
    userPoolId: environment.cognito.userPoolId
  };

  constructor(
    private http: HttpClient,
    private router: Router
  ) {
    console.log('Auth Service: Using embedded Cognito configuration', {
      clientId: this.cognitoConfig.clientId,
      clientSecret: this.cognitoConfig.clientSecret ? '***PRESENT***' : '***MISSING***',
      userPoolId: this.cognitoConfig.userPoolId
    });
    this.checkTokenExpiration();
  }

  /**
   * Get embedded Cognito configuration (synchronous access)
   */
  private getCognitoConfig(): CognitoConfig {
    return this.cognitoConfig;
  }

  /**
   * Initiate Cognito OAuth login flow using embedded configuration
   */
  login(): void {
    console.log('Auth Service: Initiating login with embedded configuration');
    const authUrl = this.buildAuthUrl();
    window.location.href = authUrl;
  }

  /**
   * Handle OAuth callback and exchange code for tokens using embedded configuration
   */
  handleCallback(code: string): Observable<CognitoTokens> {
    return new Observable(observer => {
      const config = this.getCognitoConfig();
      
      console.log('Using embedded config for token exchange:', {
        clientId: config.clientId,
        clientSecret: config.clientSecret ? '***PRESENT***' : '***MISSING***'
      });

      const tokenRequest = {
        grant_type: 'authorization_code',
        client_id: config.clientId,
        code: code,
        redirect_uri: environment.cognito.redirectUri
      };

      const body = new URLSearchParams(tokenRequest).toString();
      const basicAuth = btoa(`${config.clientId}:${config.clientSecret}`);
      
      console.log('Making token request with embedded client secret');
      
      this.http.post<CognitoTokens>(environment.cognito.tokenEndpoint, body, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${basicAuth}`
        }
      }).subscribe({
        next: (tokens) => {
          console.log('Token exchange successful with embedded client secret!');
          this.storeTokens(tokens);
          this.authStateSubject.next(true);
          observer.next(tokens);
          observer.complete();
        },
        error: (error) => {
          console.error('Token exchange failed with embedded configuration:', error);
          const enhancedError = {
            ...error,
            message: 'Authentication failed. Please ensure the embedded Cognito configuration is correct.',
            details: 'The application uses embedded Cognito configuration. Check environment variables if this error persists.'
          };
          observer.error(enhancedError);
        }
      });
    });
  }

  /**
   * Refresh access token using refresh token and embedded configuration
   */
  refreshToken(): Observable<CognitoTokens> {
    const tokens = this.getStoredTokens();
    if (!tokens?.refresh_token) {
      return throwError(() => new Error('No refresh token available'));
    }

    return new Observable(observer => {
      const config = this.getCognitoConfig();
      
      const refreshRequest = {
        grant_type: 'refresh_token',
        refresh_token: tokens.refresh_token
      };

      const body = new URLSearchParams(refreshRequest).toString();
      const basicAuth = btoa(`${config.clientId}:${config.clientSecret}`);

      this.http.post<CognitoTokens>(environment.cognito.tokenEndpoint, body, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${basicAuth}`
        }
      }).subscribe({
        next: (newTokens) => {
          if (!newTokens.refresh_token && tokens.refresh_token) {
            newTokens.refresh_token = tokens.refresh_token;
          }
          
          this.storeTokens(newTokens);
          this.authStateSubject.next(true);
          observer.next(newTokens);
          observer.complete();
        },
        error: (error) => {
          console.error('Token refresh failed with embedded configuration:', error);
          this.logout();
          const enhancedError = {
            ...error,
            message: 'Token refresh failed. Please log in again.',
            details: 'The application uses embedded Cognito configuration for token refresh.'
          };
          observer.error(enhancedError);
        }
      });
    });
  }

  logout(): void {
    this.clearTokens();
    this.authStateSubject.next(false);
    this.router.navigate(['/login']);
  }

  isAuthenticated(): boolean {
    const isAuth = this.hasValidTokens();
    console.log('Auth Service: isAuthenticated =', isAuth);
    
    if (!isAuth) {
      const tokens = this.getStoredTokens();
      if (!tokens) {
        console.log('Auth Service: No tokens stored');
      } else if (!tokens.access_token) {
        console.log('Auth Service: No access token in stored tokens');
      } else if (!tokens.id_token) {
        console.log('Auth Service: No ID token in stored tokens');
      } else if (this.areTokensExpired()) {
        console.log('Auth Service: Tokens are expired');
      }
    }
    
    return isAuth;
  }

  getAccessToken(): string | null {
    const tokens = this.getStoredTokens();
    const token = tokens?.access_token || null;
    
    if (token) {
      console.log('Auth Service: Access token found, length:', token.length);
      console.log('Auth Service: Token starts with:', token.substring(0, 20) + '...');
    } else {
      console.log('Auth Service: No access token found');
    }
    
    return token;
  }

  getIdToken(): string | null {
    const tokens = this.getStoredTokens();
    return tokens?.id_token || null;
  }

  areTokensExpired(): boolean {
    const tokens = this.getStoredTokens();
    if (!tokens) return true;

    const tokenData = this.parseJwtPayload(tokens.access_token);
    if (!tokenData?.exp) return true;

    const expirationTime = tokenData.exp * 1000;
    const currentTime = Date.now();
    const bufferTime = 5 * 60 * 1000;

    return currentTime >= (expirationTime - bufferTime);
  }

  private buildAuthUrl(): string {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: environment.cognito.clientId,
      redirect_uri: environment.cognito.redirectUri,
      scope: environment.cognito.scopes
    });

    return `${environment.cognito.authEndpoint}?${params.toString()}`;
  }



  private storeTokens(tokens: CognitoTokens): void {
    const tokenData = {
      ...tokens,
      timestamp: Date.now()
    };
    
    try {
      sessionStorage.setItem(this.STORAGE_KEY, JSON.stringify(tokenData));
    } catch (error) {
      console.error('Failed to store tokens:', error);
    }
  }

  private getStoredTokens(): CognitoTokens | null {
    try {
      const stored = sessionStorage.getItem(this.STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch (error) {
      console.error('Failed to retrieve tokens:', error);
      return null;
    }
  }

  private clearTokens(): void {
    try {
      sessionStorage.removeItem(this.STORAGE_KEY);
    } catch (error) {
      console.error('Failed to clear tokens:', error);
    }
  }

  private hasValidTokens(): boolean {
    const tokens = this.getStoredTokens();
    return !!(tokens?.access_token && tokens?.id_token && !this.areTokensExpired());
  }

  private parseJwtPayload(token: string): any {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(jsonPayload);
    } catch (error) {
      console.error('Failed to parse JWT payload:', error);
      return null;
    }
  }

  private checkTokenExpiration(): void {
    setInterval(() => {
      if (this.isAuthenticated() && this.areTokensExpired()) {
        this.refreshToken().subscribe({
          error: () => {
            console.warn('Automatic token refresh failed');
          }
        });
      }
    }, 60000);
  }
}