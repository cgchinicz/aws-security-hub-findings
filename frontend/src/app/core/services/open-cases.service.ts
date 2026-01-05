import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject, catchError, of } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface DynamoDbRecord {
  [key: string]: any;
}

export interface OpenCasesResponse {
  cases: DynamoDbRecord[];
  count: number;
  timestamp: string;
  requestId: string;
}

@Injectable({
  providedIn: 'root'
})
export class OpenCasesService {
  private readonly casesSubject = new BehaviorSubject<DynamoDbRecord[]>([]);
  private readonly loadingSubject = new BehaviorSubject<boolean>(false);
  private readonly errorSubject = new BehaviorSubject<string | null>(null);

  public readonly cases$ = this.casesSubject.asObservable();
  public readonly loading$ = this.loadingSubject.asObservable();
  public readonly error$ = this.errorSubject.asObservable();

  constructor(private http: HttpClient) {}

  /**
   * Get all records from DynamoDB table
   */
  getCases(): Observable<OpenCasesResponse> {
    this.loadingSubject.next(true);
    this.errorSubject.next(null);

    return this.http.get<OpenCasesResponse>(`${environment.apiUrl}/open-cases`)
      .pipe(
        catchError(error => {
          console.error('Error fetching open cases:', error);
          this.errorSubject.next(this.getErrorMessage(error));
          this.loadingSubject.next(false);
          throw error;
        })
      );
  }

  /**
   * Refresh cases and update the observable
   */
  refreshCases(): void {
    console.log('RefreshCases called');
    
    this.getCases().subscribe({
      next: (response) => {
        console.log('Received open cases response:', response);
        console.log('Cases count:', response.cases?.length || 0);
        this.casesSubject.next(response.cases || []);
        this.loadingSubject.next(false);
      },
      error: (error) => {
        console.error('Error in refreshCases:', error);
        this.loadingSubject.next(false);
        console.error('Failed to refresh open cases:', error);
      }
    });
  }

  private getErrorMessage(error: any): string {
    if (error.error?.message) {
      return error.error.message;
    }
    if (error.message) {
      return error.message;
    }
    if (error.status === 401) {
      return 'Authentication failed. Please log in again.';
    }
    if (error.status === 403) {
      return 'Access denied. You do not have permission to view open cases.';
    }
    if (error.status === 0) {
      return 'Network error. Please check your connection.';
    }
    return 'An unexpected error occurred while fetching open cases.';
  }
}