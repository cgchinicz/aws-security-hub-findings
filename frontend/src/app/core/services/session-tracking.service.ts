import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface SessionStartRequest {
  findingId: string;
  analystEmail: string;
  timestamp: string;
}

export interface SessionEndRequest {
  findingId: string;
  status: 'RESOLVED' | 'SUPPRESSED';
  resolverEmail: string;
  timestamp: string;
}

@Injectable({
  providedIn: 'root'
})
export class SessionTrackingService {

  constructor(private http: HttpClient) {}

  /**
   * Start a session for a finding
   */
  startSession(findingId: string): Observable<void> {
    const analystEmail = this.getAnalystEmail();
    const timestamp = this.getCurrentTimestamp();

    const request: SessionStartRequest = {
      findingId,
      analystEmail,
      timestamp
    };

    return this.http.post<void>(`${environment.apiUrl}/findings/${findingId}/session/start`, request)
      .pipe(
        catchError(error => {
          console.error('Error starting session:', error);
          return throwError(() => error);
        })
      );
  }

  /**
   * End a session for a finding
   */
  endSession(findingId: string, status: 'RESOLVED' | 'SUPPRESSED'): Observable<void> {
    const resolverEmail = this.getAnalystEmail();
    const timestamp = this.getCurrentTimestamp();

    const request: SessionEndRequest = {
      findingId,
      status,
      resolverEmail,
      timestamp
    };

    return this.http.post<void>(`${environment.apiUrl}/findings/${findingId}/session/end`, request)
      .pipe(
        catchError(error => {
          console.error('Error ending session:', error);
          return throwError(() => error);
        })
      );
  }

  /**
   * Extract analyst email from stored JWT token
   */
  getAnalystEmail(): string {
    try {
      const tokens = this.getStoredTokens();
      if (!tokens?.id_token) {
        throw new Error('No ID token available');
      }

      const payload = this.parseJwtPayload(tokens.id_token);
      if (!payload) {
        throw new Error('Failed to parse JWT payload');
      }

      // Extract email from JWT payload
      // Common JWT email claims: email, preferred_username, sub
      const email = payload.email || payload.preferred_username || payload.sub;
      
      if (!email) {
        throw new Error('No email found in JWT token');
      }

      return email;
    } catch (error) {
      console.error('Error extracting analyst email:', error);
      throw error;
    }
  }

  /**
   * Get current timestamp in ISO format
   */
  getCurrentTimestamp(): string {
    return new Date().toISOString();
  }

  /**
   * Parse JWT payload from token
   */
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

  /**
   * Get stored tokens from session storage
   */
  private getStoredTokens(): any {
    try {
      const stored = sessionStorage.getItem('security_hub_tokens');
      return stored ? JSON.parse(stored) : null;
    } catch (error) {
      console.error('Failed to retrieve tokens:', error);
      throw error; // Re-throw the original error instead of returning null
    }
  }
}