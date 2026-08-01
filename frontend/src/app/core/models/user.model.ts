export interface User {
  id: string;
  email: string;
  username: string;
  displayName?: string;
  createdAt?: string;
  firstName?: string;
  lastName?: string;
  gender?: string;
  age?: number;
  weight?: number;
  height?: number;
  favoriteExercise?: string;
  country?: string;
  gym?: string;
}

export interface UpdateProfilePayload {
  firstName?: string;
  lastName?: string;
  gender?: string;
  age?: number;
  weight?: number;
  height?: number;
  favoriteExercise?: string;
  country?: string;
  gym?: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  username: string;
  password: string;
  displayName?: string;
}
