import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../../database/prisma.service';
import { CreateUserDto } from './dto/create-role-dto';
import { UpdateUserDto } from './dto/create-user-dto';
import { AssignRolesDto } from './dto/assign-roles-dto';
import { ChangePasswordDto } from './dto/change-password-dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (existingUser) {
      throw new ConflictException(
        'A user with this email already exists',
      );
    }

    if (dto.roleIds?.length) {
      await this.validateRoles(dto.roleIds);
    }

    const saltRounds = Number(
      process.env.BCRYPT_SALT_ROUNDS ?? 12,
    );

    const passwordHash = await bcrypt.hash(
      dto.password,
      saltRounds,
    );

    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),

        userRoles: dto.roleIds?.length
          ? {
              create: dto.roleIds.map((roleId) => ({
                role: {
                  connect: {
                    id: roleId,
                  },
                },
              })),
            }
          : undefined,
      },

      select: this.safeUserSelection(),
    });

    return user;
  }

  async findAll() {
    return this.prisma.user.findMany({
      select: this.safeUserSelection(),

      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: {
        id,
      },

      select: this.safeUserSelection(),
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findByEmailForAuthentication(email: string) {
    return this.prisma.user.findUnique({
      where: {
        email: email.trim().toLowerCase(),
      },

      include: {
        userRole: {
          include: {
            role: true,
          },
        },
      },
    });
  }

  async update(id: string, dto: UpdateUserDto) {
    await this.findOne(id);

    const normalizedEmail = dto.email
      ? dto.email.trim().toLowerCase()
      : undefined;

    if (normalizedEmail) {
      const duplicateUser = await this.prisma.user.findFirst({
        where: {
          email: normalizedEmail,
          NOT: {
            id,
          },
        },
      });

      if (duplicateUser) {
        throw new ConflictException(
          'A user with this email already exists',
        );
      }
    }

    return this.prisma.user.update({
      where: {
        id,
      },

      data: {
        email: normalizedEmail,
        firstName: dto.firstName?.trim(),
        lastName: dto.lastName?.trim(),
        isActive: dto.isActive,
      },

      select: this.safeUserSelection(),
    });
  }

  async assignRoles(
    userId: string,
    dto: AssignRolesDto,
  ) {
    await this.findOne(userId);
    await this.validateRoles(dto.roleIds);

    return this.prisma.$transaction(async (transaction) => {
      await transaction.userRole.deleteMany({
        where: {
          userId,
        },
      });

      await transaction.userRole.createMany({
        data: dto.roleIds.map((roleId) => ({
          userId,
          roleId,
        })),

        skipDuplicates: true,
      });

      return transaction.user.findUnique({
        where: {
          id: userId,
        },

        select: this.safeUserSelection(),
      });
    });
  }

  async addRole(
    userId: string,
    roleId: string,
  ) {
    await this.findOne(userId);
    await this.validateRoles([roleId]);

    const existingAssignment =
      await this.prisma.userRole.findUnique({
        where: {
          userId_roleId: {
            userId,
            roleId,
          },
        },
      });

    if (existingAssignment) {
      throw new ConflictException(
        'Role is already assigned to this user',
      );
    }

    await this.prisma.userRole.create({
      data: {
        userId,
        roleId,
      },
    });

    return this.findOne(userId);
  }

  async removeRole(
    userId: string,
    roleId: string,
  ) {
    await this.findOne(userId);

    const assignment =
      await this.prisma.userRole.findUnique({
        where: {
          userId_roleId: {
            userId,
            roleId,
          },
        },
      });

    if (!assignment) {
      throw new NotFoundException(
        'Role is not assigned to this user',
      );
    }

    await this.prisma.userRole.delete({
      where: {
        userId_roleId: {
          userId,
          roleId,
        },
      },
    });

    return this.findOne(userId);
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ) {
    await this.findOne(userId);

    const saltRounds = Number(
      process.env.BCRYPT_SALT_ROUNDS ?? 12,
    );

    const passwordHash = await bcrypt.hash(
      dto.password,
      saltRounds,
    );

    await this.prisma.user.update({
      where: {
        id: userId,
      },

      data: {
        passwordHash,
      },
    });

    return {
      message: 'Password changed successfully',
    };
  }

  async deactivate(id: string) {
    await this.findOne(id);

    await this.prisma.user.update({
      where: {
        id,
      },

      data: {
        isActive: false,
      },
    });

    return {
      message: 'User deactivated successfully',
    };
  }

  private async validateRoles(
    roleIds: string[],
  ): Promise<void> {
    const uniqueRoleIds = [...new Set(roleIds)];

    const roles = await this.prisma.role.findMany({
      where: {
        id: {
          in: uniqueRoleIds,
        },

        isActive: true,
      },

      select: {
        id: true,
      },
    });

    if (roles.length !== uniqueRoleIds.length) {
      throw new BadRequestException(
        'One or more roles are invalid or inactive',
      );
    }
  }

  private safeUserSelection() {
    return {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,

      userRoles: {
        select: {
          assignedAt: true,

          role: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
        },
      },
    } as const;
  }
}