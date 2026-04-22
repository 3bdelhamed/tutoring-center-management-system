import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { UsersService } from './modules/users/users.service';
import { Role } from './common/types/roles.enum';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const usersService = app.get(UsersService);

  const users = [
    {
      fullName: 'System Admin',
      phone: '0100000000',
      password: 'admin123',
      role: Role.ADMIN,
    },
    {
      fullName: 'Reception User',
      phone: '0101111111',
      password: 'reception123',
      role: Role.RECEPTION,
    },
    {
      fullName: 'Assistant User',
      phone: '0102222222',
      password: 'assistant123',
      role: Role.ASSISTANT,
    },
    {
      fullName: 'Teacher User',
      phone: '0103333333',
      password: 'teacher123',
      role: Role.TEACHER,
    },
    {
      fullName: 'Student User',
      phone: '0104444444',
      password: 'student123',
      role: Role.STUDENT,
    },
  ];

  for (const user of users) {
    try {
      const created = await usersService.create(user);
      console.log(
        `✅ ${user.role} seeded: ${created.id} (phone: ${user.phone})`,
      );
    } catch (error: any) {
      if (error.message?.includes('already registered')) {
        console.log(`ℹ️  ${user.role} already exists`);
      } else {
        console.error(`❌ ${user.role} seed failed:`, error.message);
      }
    }
  }

  await app.close();
}
bootstrap();
