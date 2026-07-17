import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma.service';
import { CreateRoleDto } from './dto/create-role-dto';

@Injectable()
export class RolesService {

  constructor(private readonly prisma: PrismaService) { }

  async create(dto: CreateRoleDto) {
    const normalizedName = dto.name.trim().toLowerCase();
    const existingRole = await this.prisma.role.findUnique({
      where: { name: normalizedName },
    },
    );

    if (existingRole) {
      throw new ConflictException(`Role with name "${normalizedName}" already exists.`);
    }
    return this.prisma.role.create({
      data: {
        name: normalizedName,
        description: dto.description,
        isActive: dto.isActive ?? true,
      },
    })
  }

  async findAll() {
    return this.prisma.role.findMany({
      include: {
        _count: {
          select: { userRoles: true },
        },
      },

      orderBy: { name: 'asc' },
    }
    );
  }

  async findOne(id: string) {
    const role = this.prisma.role.findUnique({
      where: { id },
      include: {
        userRoles: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                isActive: true,
              }
            }
          }
        }
      }

    });
    if (!role) {
      throw new NotFoundException(`Role with id "${id}" not found.`);
    }
    return role;
  }



  async update(id: string, dto: CreateRoleDto) {
    await this.findOne(id); // Ensure the role exists before updating
    const normalizedName = dto.name ? dto.name.trim().toLowerCase() : undefined;
    if (normalizedName) {
      const dublicateRole = await this.prisma.role.findFirst({
        where: {
          name: normalizedName,
          NOT: { id }
        },
      },
      );
      if (dublicateRole) {
        throw new ConflictException(`Role with name "${normalizedName}" already exists.`);
      }
    }

    return this.prisma.role.update({
      where: { id },
      data: {
        name: normalizedName,
        description: dto.description,
        isActive: dto.isActive,
      },
    });
  }

  async remove(id: string) {
    const role = await this.prisma.role.findUnique({
      where: {
        id,
      },
      include: {
        _count: {
          select: {
            userRoles: true,
          },
        },
      },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    if (role._count.userRoles > 0) {
      throw new BadRequestException(
        'Role cannot be deleted because it is assigned to users',
      );
    }

    await this.prisma.role.delete({
      where: {
        id,
      },
    });

    return {
      message: 'Role deleted successfully',
    };
  }
}