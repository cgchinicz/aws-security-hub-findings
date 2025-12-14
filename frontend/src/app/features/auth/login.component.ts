import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="login-container">
      <mat-card class="login-card">
        <mat-card-header>
          <mat-card-title>Security Hub Findings</mat-card-title>
          <mat-card-subtitle>SOC Agent Portal</mat-card-subtitle>
        </mat-card-header>
        
        <mat-card-content>
          <p>Access AWS Security Hub findings securely through your organization's authentication system.</p>
        </mat-card-content>
        
        <mat-card-actions align="end">
          <button mat-raised-button color="primary" (click)="login()">
            <mat-icon>login</mat-icon>
            Sign In with AWS Cognito
          </button>
        </mat-card-actions>
      </mat-card>
    </div>
  `,
  styles: [`
    .login-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 80vh;
      padding: 20px;
    }
    
    .login-card {
      max-width: 400px;
      width: 100%;
    }
    
    mat-card-content p {
      margin: 16px 0;
      color: #666;
    }
  `]
})
export class LoginComponent {
  constructor(private authService: AuthService) {}

  login(): void {
    this.authService.login();
  }
}