import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCardModule } from '@angular/material/card';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-callback',
  standalone: true,
  imports: [CommonModule, MatProgressSpinnerModule, MatCardModule],
  template: `
    <div class="callback-container">
      <mat-card class="callback-card">
        <mat-card-content>
          <div class="spinner-container">
            <mat-spinner diameter="50"></mat-spinner>
            <p>{{ message }}</p>
          </div>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .callback-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 80vh;
      padding: 20px;
    }
    
    .callback-card {
      max-width: 400px;
      width: 100%;
    }
    
    .spinner-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 20px;
    }
    
    .spinner-container p {
      margin-top: 16px;
      text-align: center;
    }
  `]
})
export class CallbackComponent implements OnInit {
  message = 'Processing authentication...';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const code = params['code'];
      const error = params['error'];

      if (error) {
        this.message = 'Authentication failed. Redirecting to login...';
        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 2000);
        return;
      }

      if (code) {
        this.message = 'Exchanging authorization code for tokens...';
        this.authService.handleCallback(code).subscribe({
          next: () => {
            this.message = 'Authentication successful! Redirecting...';
            setTimeout(() => {
              this.router.navigate(['/findings']);
            }, 1000);
          },
          error: (error) => {
            console.error('Authentication callback failed:', error);
            this.message = 'Authentication failed. Redirecting to login...';
            setTimeout(() => {
              this.router.navigate(['/login']);
            }, 2000);
          }
        });
      } else {
        this.message = 'Invalid callback. Redirecting to login...';
        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 2000);
      }
    });
  }
}