export interface ProvisionAuthRequest {
  provision_key: string;
}

export interface ProvisionAuthResponse {
  success: boolean;
  message: string;
  timestamp: number;
  provision_id?: string;
}
