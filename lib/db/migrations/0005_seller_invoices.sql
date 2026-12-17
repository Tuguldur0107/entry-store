CREATE TABLE "store_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN "net_mnt" bigint;--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN "vat_mnt" bigint;--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN "requires_invoice" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN "seller_ebarimt_no" text;--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN "seller_invoiced_at" timestamp with time zone;