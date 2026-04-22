import { MigrationInterface, QueryRunner } from "typeorm";

export class SchemaUpdate1776688380255 implements MigrationInterface {
    name = 'SchemaUpdate1776688380255'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."user_role_enum" AS ENUM('ADMIN', 'RECEPTION', 'ASSISTANT', 'TEACHER', 'STUDENT')`);
        await queryRunner.query(`CREATE TYPE "public"."user_status_enum" AS ENUM('REGISTERED', 'ACTIVE', 'BANNED')`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "fullName" character varying NOT NULL, "phone" character varying NOT NULL, "role" "public"."user_role_enum" NOT NULL, "status" "public"."user_status_enum" NOT NULL DEFAULT 'ACTIVE', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_a000cca60bcf04454e727699490" UNIQUE ("phone"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "courses" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "subject" character varying NOT NULL, "teacherId" uuid NOT NULL, "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_3f70a487cc718ad8eda4e6d58c9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "grade_pricing" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "courseId" uuid NOT NULL, "grade" character varying NOT NULL, "price" numeric(10,2) NOT NULL, "graceDays" integer NOT NULL, "centerSharePercent" numeric(5,2) NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_0eab20d8a797ae5bc8560f54e25" UNIQUE ("courseId", "grade"), CONSTRAINT "PK_a1048c3c616ec8a932d54d649d2" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."enrollment_status_enum" AS ENUM('ACTIVE', 'CANCELLED', 'COMPLETED')`);
        await queryRunner.query(`CREATE TABLE "enrollments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "studentId" uuid NOT NULL, "courseId" uuid NOT NULL, "gradePricingId" uuid NOT NULL, "status" "public"."enrollment_status_enum" NOT NULL DEFAULT 'ACTIVE', "enrolledAt" TIMESTAMP NOT NULL, "cancelledAt" TIMESTAMP, CONSTRAINT "PK_7c0f752f9fb68bf6ed7367ab00f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."subscription_status_enum" AS ENUM('NOT_STARTED', 'GRACE', 'PARTIAL', 'ACTIVE', 'BLOCKED', 'CANCELLED')`);
        await queryRunner.query(`CREATE TABLE "subscriptions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "enrollmentId" uuid NOT NULL, "month" integer NOT NULL, "year" integer NOT NULL, "requiredAmount" numeric(10,2) NOT NULL, "paidAmount" numeric(10,2) NOT NULL DEFAULT '0', "graceDays" integer NOT NULL, "graceDeadline" date NOT NULL, "status" "public"."subscription_status_enum" NOT NULL, "cancelledAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_83718daf2d4f7e6241a6524ce6b" UNIQUE ("enrollmentId", "month", "year"), CONSTRAINT "PK_a87248d73155605cf782be9ee5e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "payments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "enrollmentId" uuid NOT NULL, "subscriptionId" uuid NOT NULL, "amount" numeric(10,2) NOT NULL, "teacherShare" numeric(10,2) NOT NULL, "centerShare" numeric(10,2) NOT NULL, "recordedById" uuid NOT NULL, "paidAt" TIMESTAMP NOT NULL, CONSTRAINT "PK_197ab7af18c93fbb0c9b28b4a59" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "teacher_financials" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "teacherId" uuid NOT NULL, "totalEarned" numeric(12,2) NOT NULL DEFAULT '0', "totalWithdrawn" numeric(12,2) NOT NULL DEFAULT '0', "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_2950285638352f1d3e0ed361545" UNIQUE ("teacherId"), CONSTRAINT "REL_2950285638352f1d3e0ed36154" UNIQUE ("teacherId"), CONSTRAINT "PK_eafa7def9f49218a7a560e82c48" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "withdrawals" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "teacherId" uuid NOT NULL, "amount" numeric(10,2) NOT NULL, "recordedById" uuid NOT NULL, "withdrawnAt" TIMESTAMP NOT NULL, "note" character varying, CONSTRAINT "PK_9871ec481baa7755f8bd8b7c7e9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "safe" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "totalCollected" numeric(15,2) NOT NULL DEFAULT '0', "totalWithdrawn" numeric(15,2) NOT NULL DEFAULT '0', "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_7c551d64e4cedf70d4d9e40a327" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "attendances" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "enrollmentId" uuid NOT NULL, "subscriptionId" uuid NOT NULL, "attendedAt" date NOT NULL, "isOverride" boolean NOT NULL DEFAULT false, "overrideReason" character varying, "recordedById" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_b3287c5db796e267585682cac4a" UNIQUE ("enrollmentId", "attendedAt"), CONSTRAINT "PK_483ed97cd4cd43ab4a117516b69" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "courses" ADD CONSTRAINT "FK_f921bd9bb6d061b90d386fa3721" FOREIGN KEY ("teacherId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "grade_pricing" ADD CONSTRAINT "FK_9682a90982793ecd76ed2de0908" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "FK_bf3ba3dfa95e2df7388eb4589fd" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "FK_60dd0ae4e21002e63a5fdefeec8" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "enrollments" ADD CONSTRAINT "FK_19bc4e3bba6d9c7b154065e18ba" FOREIGN KEY ("gradePricingId") REFERENCES "grade_pricing"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "subscriptions" ADD CONSTRAINT "FK_bdb8022c91f53d5a2665154868d" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "FK_464b05dd47d8e121425b1925bee" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "FK_2017d0cbfdbfec6b1b388e6aa08" FOREIGN KEY ("subscriptionId") REFERENCES "subscriptions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "FK_6fd182b885ee75c7e0ba258062e" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "teacher_financials" ADD CONSTRAINT "FK_2950285638352f1d3e0ed361545" FOREIGN KEY ("teacherId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "withdrawals" ADD CONSTRAINT "FK_88a0a180dae12cda8bc51e2968b" FOREIGN KEY ("teacherId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "withdrawals" ADD CONSTRAINT "FK_5dd26c1be442f6f29b2d081c902" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "attendances" ADD CONSTRAINT "FK_7b055f83b874086256f82ce5f60" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "attendances" ADD CONSTRAINT "FK_d774556c7be21c9e6cc9b23f06f" FOREIGN KEY ("subscriptionId") REFERENCES "subscriptions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "attendances" ADD CONSTRAINT "FK_2d97f6fe346b56c57172fb714de" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "attendances" DROP CONSTRAINT "FK_2d97f6fe346b56c57172fb714de"`);
        await queryRunner.query(`ALTER TABLE "attendances" DROP CONSTRAINT "FK_d774556c7be21c9e6cc9b23f06f"`);
        await queryRunner.query(`ALTER TABLE "attendances" DROP CONSTRAINT "FK_7b055f83b874086256f82ce5f60"`);
        await queryRunner.query(`ALTER TABLE "withdrawals" DROP CONSTRAINT "FK_5dd26c1be442f6f29b2d081c902"`);
        await queryRunner.query(`ALTER TABLE "withdrawals" DROP CONSTRAINT "FK_88a0a180dae12cda8bc51e2968b"`);
        await queryRunner.query(`ALTER TABLE "teacher_financials" DROP CONSTRAINT "FK_2950285638352f1d3e0ed361545"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP CONSTRAINT "FK_6fd182b885ee75c7e0ba258062e"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP CONSTRAINT "FK_2017d0cbfdbfec6b1b388e6aa08"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP CONSTRAINT "FK_464b05dd47d8e121425b1925bee"`);
        await queryRunner.query(`ALTER TABLE "subscriptions" DROP CONSTRAINT "FK_bdb8022c91f53d5a2665154868d"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP CONSTRAINT "FK_19bc4e3bba6d9c7b154065e18ba"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP CONSTRAINT "FK_60dd0ae4e21002e63a5fdefeec8"`);
        await queryRunner.query(`ALTER TABLE "enrollments" DROP CONSTRAINT "FK_bf3ba3dfa95e2df7388eb4589fd"`);
        await queryRunner.query(`ALTER TABLE "grade_pricing" DROP CONSTRAINT "FK_9682a90982793ecd76ed2de0908"`);
        await queryRunner.query(`ALTER TABLE "courses" DROP CONSTRAINT "FK_f921bd9bb6d061b90d386fa3721"`);
        await queryRunner.query(`DROP TABLE "attendances"`);
        await queryRunner.query(`DROP TABLE "safe"`);
        await queryRunner.query(`DROP TABLE "withdrawals"`);
        await queryRunner.query(`DROP TABLE "teacher_financials"`);
        await queryRunner.query(`DROP TABLE "payments"`);
        await queryRunner.query(`DROP TABLE "subscriptions"`);
        await queryRunner.query(`DROP TYPE "public"."subscription_status_enum"`);
        await queryRunner.query(`DROP TABLE "enrollments"`);
        await queryRunner.query(`DROP TYPE "public"."enrollment_status_enum"`);
        await queryRunner.query(`DROP TABLE "grade_pricing"`);
        await queryRunner.query(`DROP TABLE "courses"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TYPE "public"."user_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."user_role_enum"`);
    }

}
