import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { RegisterUserUseCase } from '../../application/register-user.use-case';
import { LoginUserUseCase } from '../../application/login-user.use-case';
import { GetProfileUseCase } from '../../application/get-profile.use-case';
import { UpdateProfileUseCase } from '../../application/update-profile.use-case';
import { CreateUserDto } from '../../application/dto/create-user.dto';
import { UpdateUserDto } from '../../application/dto/update-user.dto';
import { LoginDto } from '../../application/dto/login.dto';

type AuthedRequest = Request & { user: { userId: string } };

@Controller()
export class AuthController {
  constructor(
    private readonly registerUser: RegisterUserUseCase,
    private readonly loginUser: LoginUserUseCase,
    private readonly getProfile: GetProfileUseCase,
    private readonly updateProfile: UpdateProfileUseCase,
  ) {}

  // Stricter than the global default — these are the brute-force targets.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('auth/register')
  register(@Body() dto: CreateUserDto) {
    return this.registerUser.execute(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('auth/login')
  login(@Body() dto: LoginDto) {
    return this.loginUser.execute(dto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('users/profile')
  profile(@Req() req: AuthedRequest) {
    return this.getProfile.execute(req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('users/profile')
  updateOwnProfile(@Req() req: AuthedRequest, @Body() dto: UpdateUserDto) {
    return this.updateProfile.execute(req.user.userId, dto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('users/:id')
  findOne(@Req() req: AuthedRequest) {
    return this.getProfile.execute(req.user.userId);
  }
}
