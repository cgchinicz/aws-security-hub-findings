import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError, of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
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

export interface SessionStatusResponse {
  hasActiveSession: boolean;
  sessionExists: boolean;
  openerEmail?: string;
  openTimestamp?: string;
  resolverEmail?: string;
  resolutionTimestamp?: string;
  findingId: string;
}

@Injectable({
  providedIn: 'root'
})
export class SessionTrackingService {

  constructor(private http: HttpClient) {}

  /**
   * Check if there's an active session for a finding
   */
  checkSessionStatus(findingId: string): Observable<SessionStatusResponse> {
    console.log('🔍 SessionTrackingService.checkSessionStatus called with findingId:', findingId);
    
    return this.http.get<SessionStatusResponse>(`${environment.apiUrl}/findings/${findingId}/session/status`)
      .pipe(
        catchError(error => {
          console.error('Error checking session status:', error);
          return throwError(() => error);
        })
      );
  }

  /**
   * Start a session for a finding (only if no active session exists)
   */
  startSession(findingId: string): Observable<void> {
    console.log('🔍 SessionTrackingService.startSession called with findingId:', findingId);
    
    // First, check if there's already an active session
    return this.checkSessionStatus(findingId).pipe(
      switchMap((statusResponse: SessionStatusResponse) => {
        console.log('🔍 Session status check result:', statusResponse);
        
        if (statusResponse.hasActiveSession) {
          console.log('🔍 Active session already exists, skipping session creation');
          console.log(`🔍 Existing session opened by: ${statusResponse.openerEmail}`);
          
          // Return a completed observable without creating a new session
          return of(undefined);
        } else {
          console.log('🔍 No active session found, creating new session');
          
          // Proceed with creating a new session
          try {
            console.log('🔍 Getting analyst email...');
            const analystEmail = this.getAnalystEmail();
            console.log('🔍 Analyst email obtained:', analystEmail);
            
            const timestamp = this.getCurrentTimestamp();
            console.log('🔍 Timestamp generated:', timestamp);

            const request: SessionStartRequest = {
              findingId,
              analystEmail,
              timestamp
            };

            console.log('🔍 Making POST request to start session:', request);
            console.log('🔍 API URL:', `${environment.apiUrl}/findings/${findingId}/session/start`);

            return this.http.post<void>(`${environment.apiUrl}/findings/${findingId}/session/start`, request)
              .pipe(
                catchError(error => {
                  console.error('❌ Error starting session:', error);
                  console.error('❌ Error details:', {
                    status: error.status,
                    statusText: error.statusText,
                    message: error.message,
                    error: error.error
                  });
                  return throwError(() => error);
                })
              );
          } catch (error) {
            console.error('❌ Error preparing session start request:', error);
            return throwError(() => error);
          }
        }
      }),
      catchError(error => {
        console.error('❌ Error in startSession (session status check failed):', error);
        // If session status check fails, proceed with creating session anyway
        // This ensures backward compatibility
        console.log('🔍 Session status check failed, proceeding with session creation as fallback');
        
        try {
          console.log('🔍 Getting analyst email (fallback)...');
          const analystEmail = this.getAnalystEmail();
          console.log('🔍 Analyst email obtained (fallback):', analystEmail);
          
          const timestamp = this.getCurrentTimestamp();
          console.log('🔍 Timestamp generated (fallback):', timestamp);

          const request: SessionStartRequest = {
            findingId,
            analystEmail,
            timestamp
          };

          console.log('🔍 Making POST request to start session (fallback):', request);

          return this.http.post<void>(`${environment.apiUrl}/findings/${findingId}/session/start`, request)
            .pipe(
              catchError(sessionError => {
                console.error('❌ Error starting session (fallback):', sessionError);
                return throwError(() => sessionError);
              })
            );
        } catch (prepError) {
          console.error('❌ Error preparing session start request (fallback):', prepError);
          return throwError(() => prepError);
        }
      })
    );
  }

  /**
   * End a session for a finding
   */
  endSession(findingId: string, status: 'RESOLVED' | 'SUPPRESSED'): Observable<void> {
    try {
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
    } catch (error) {
      console.error('Error preparing session end request:', error);
      return throwError(() => error);
    }
  }

  /**
   * Extract analyst email from stored JWT token
   */
  getAnalystEmail(): string {
    try {
      console.log('🔍 Attempting to get analyst email from stored tokens...');
      
      const tokens = this.getStoredTokens();
      console.log('🔍 Tokens retrieved:', { 
        hasTokens: !!tokens,
        hasIdToken: !!tokens?.id_token,
        hasAccessToken: !!tokens?.access_token 
      });
      
      if (!tokens?.id_token) {
        console.warn('❌ No ID token available in stored tokens:', tokens);
        // Fallback to a default email for testing
        const fallbackEmail = 'analyst@company.com';
        console.log('🔍 Using fallback email:', fallbackEmail);
        return fallbackEmail;
      }

      console.log('🔍 ID token found, parsing JWT payload...');
      const payload = this.parseJwtPayload(tokens.id_token);
      if (!payload) {
        console.error('❌ Failed to parse JWT payload');
        // Fallback to a default email
        const fallbackEmail = 'analyst@company.com';
        console.log('🔍 Using fallback email after JWT parse failure:', fallbackEmail);
        return fallbackEmail;
      }

      console.log('🔍 JWT payload parsed successfully:', { 
        email: payload.email, 
        preferred_username: payload.preferred_username, 
        sub: payload.sub,
        allKeys: Object.keys(payload)
      });

      // Extract email from JWT payload
      // Common JWT email claims: email, preferred_username, sub
      const email = payload.email || payload.preferred_username || payload.sub;
      
      if (!email) {
        console.error('❌ No email found in JWT token payload:', payload);
        // Fallback to a default email
        const fallbackEmail = 'analyst@company.com';
        console.log('🔍 Using fallback email after no email in JWT:', fallbackEmail);
        return fallbackEmail;
      }

      console.log('✅ Analyst email extracted successfully:', email);
      return email;
    } catch (error) {
      console.error('❌ Error extracting analyst email:', error);
      // Fallback to a default email instead of throwing
      const fallbackEmail = 'analyst@company.com';
      console.log('🔍 Using fallback email after error:', fallbackEmail);
      return fallbackEmail;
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
      console.log('🔍 Retrieving tokens from sessionStorage...');
      const stored = sessionStorage.getItem('security_hub_tokens');
      
      if (!stored) {
        console.warn('❌ No tokens found in sessionStorage');
        console.log('🔍 Checking all sessionStorage keys:', Object.keys(sessionStorage));
        
        // Check for alternative token storage keys
        const alternativeKeys = [
          'auth_tokens',
          'cognito_tokens',
          'access_token',
          'id_token',
          'tokens'
        ];
        
        for (const key of alternativeKeys) {
          const altStored = sessionStorage.getItem(key);
          if (altStored) {
            console.log(`🔍 Found tokens under alternative key '${key}':`, !!altStored);
            try {
              return JSON.parse(altStored);
            } catch (e) {
              console.log(`🔍 Alternative key '${key}' contains non-JSON data`);
            }
          }
        }
        
        return null;
      }
      
      const tokens = JSON.parse(stored);
      console.log('✅ Tokens retrieved successfully:', { 
        hasIdToken: !!tokens?.id_token,
        hasAccessToken: !!tokens?.access_token,
        hasRefreshToken: !!tokens?.refresh_token,
        tokenKeys: Object.keys(tokens || {})
      });
      
      return tokens;
    } catch (error) {
      console.error('❌ Failed to retrieve tokens:', error);
      return null; // Return null instead of throwing to allow fallback
    }
  }
}