export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      app_errors: {
        Row: {
          context: Json | null
          created_at: string
          id: number
          message: string
          source: string
        }
        Insert: {
          context?: Json | null
          created_at?: string
          id?: never
          message: string
          source: string
        }
        Update: {
          context?: Json | null
          created_at?: string
          id?: never
          message?: string
          source?: string
        }
        Relationships: []
      }
      appointment_status_history: {
        Row: {
          appointment_id: string
          changed_by: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["appointment_status"] | null
          id: string
          reason: string | null
          to_status: Database["public"]["Enums"]["appointment_status"]
        }
        Insert: {
          appointment_id: string
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["appointment_status"] | null
          id?: string
          reason?: string | null
          to_status: Database["public"]["Enums"]["appointment_status"]
        }
        Update: {
          appointment_id?: string
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["appointment_status"] | null
          id?: string
          reason?: string | null
          to_status?: Database["public"]["Enums"]["appointment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "appointment_status_history_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      appointment_payment_links: {
        Row: {
          appointment_id: string
          business_id: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          revoked_at: string | null
          token_hash: string
        }
        Insert: {
          appointment_id: string
          business_id: string
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          appointment_id?: string
          business_id?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: []
      }
      appointments: {
        Row: {
          access_token: string
          business_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          deposit_required: number
          duration_minutes: number
          employee_id: string
          ends_at: string
          hold_expires_at: string | null
          id: string
          idempotency_key: string
          prep_minutes: number
          service_id: string | null
          service_name: string
          service_price: number
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
        }
        Insert: {
          access_token?: string
          business_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          deposit_required?: number
          duration_minutes: number
          employee_id: string
          ends_at: string
          hold_expires_at?: string | null
          id?: string
          idempotency_key: string
          prep_minutes?: number
          service_id?: string | null
          service_name: string
          service_price: number
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
        }
        Update: {
          access_token?: string
          business_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          deposit_required?: number
          duration_minutes?: number
          employee_id?: string
          ends_at?: string
          hold_expires_at?: string | null
          id?: string
          idempotency_key?: string
          prep_minutes?: number
          service_id?: string | null
          service_name?: string
          service_price?: number
          starts_at?: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "appointments_employee_id_business_id_fkey"
            columns: ["employee_id", "business_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "appointments_service_id_business_id_fkey"
            columns: ["service_id", "business_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          business_id: string | null
          created_at: string
          details: Json | null
          entity: string
          entity_id: string | null
          id: number
        }
        Insert: {
          action: string
          actor_id?: string | null
          business_id?: string | null
          created_at?: string
          details?: Json | null
          entity: string
          entity_id?: string | null
          id?: never
        }
        Update: {
          action?: string
          actor_id?: string | null
          business_id?: string | null
          created_at?: string
          details?: Json | null
          entity?: string
          entity_id?: string | null
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_members: {
        Row: {
          business_id: string
          created_at: string
          role: Database["public"]["Enums"]["business_role"]
          user_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          role?: Database["public"]["Enums"]["business_role"]
          user_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          role?: Database["public"]["Enums"]["business_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_members_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      business_settings: {
        Row: {
          accepts_cash: boolean
          accepts_transfer: boolean
          bank_instructions: string | null
          booking_hold_minutes: number
          buffer_minutes: number
          business_id: string
          cancellation_hours: number
          cancellation_policy: string | null
          created_at: string
          currency: string
          default_deposit_mode: Database["public"]["Enums"]["deposit_mode"]
          default_deposit_value: number
          max_days_ahead: number
          min_notice_minutes: number
          reminder_24h: boolean
          reminder_2h: boolean
          slot_interval_minutes: number
          time_format_24h: boolean
          updated_at: string
        }
        Insert: {
          accepts_cash?: boolean
          accepts_transfer?: boolean
          bank_instructions?: string | null
          booking_hold_minutes?: number
          buffer_minutes?: number
          business_id: string
          cancellation_hours?: number
          cancellation_policy?: string | null
          created_at?: string
          currency?: string
          default_deposit_mode?: Database["public"]["Enums"]["deposit_mode"]
          default_deposit_value?: number
          max_days_ahead?: number
          min_notice_minutes?: number
          reminder_24h?: boolean
          reminder_2h?: boolean
          slot_interval_minutes?: number
          time_format_24h?: boolean
          updated_at?: string
        }
        Update: {
          accepts_cash?: boolean
          accepts_transfer?: boolean
          bank_instructions?: string | null
          booking_hold_minutes?: number
          buffer_minutes?: number
          business_id?: string
          cancellation_hours?: number
          cancellation_policy?: string | null
          created_at?: string
          currency?: string
          default_deposit_mode?: Database["public"]["Enums"]["deposit_mode"]
          default_deposit_value?: number
          max_days_ahead?: number
          min_notice_minutes?: number
          reminder_24h?: boolean
          reminder_2h?: boolean
          slot_interval_minutes?: number
          time_format_24h?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          address: string | null
          brand_color: string | null
          category: string
          cover_path: string | null
          created_at: string
          description: string | null
          id: string
          logo_path: string | null
          maps_url: string | null
          name: string
          phone: string | null
          slug: string
          status: Database["public"]["Enums"]["business_status"]
          status_reason: string | null
          tagline: string | null
          timezone: string
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          address?: string | null
          brand_color?: string | null
          category: string
          cover_path?: string | null
          created_at?: string
          description?: string | null
          id?: string
          logo_path?: string | null
          maps_url?: string | null
          name: string
          phone?: string | null
          slug: string
          status?: Database["public"]["Enums"]["business_status"]
          status_reason?: string | null
          tagline?: string | null
          timezone?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          address?: string | null
          brand_color?: string | null
          category?: string
          cover_path?: string | null
          created_at?: string
          description?: string | null
          id?: string
          logo_path?: string | null
          maps_url?: string | null
          name?: string
          phone?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["business_status"]
          status_reason?: string | null
          tagline?: string | null
          timezone?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      customers: {
        Row: {
          accepts_email: boolean
          accepts_whatsapp: boolean
          business_id: string
          created_at: string
          email: string | null
          id: string
          internal_notes: string | null
          name: string
          phone: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          accepts_email?: boolean
          accepts_whatsapp?: boolean
          business_id: string
          created_at?: string
          email?: string | null
          id?: string
          internal_notes?: string | null
          name: string
          phone: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          accepts_email?: boolean
          accepts_whatsapp?: boolean
          business_id?: string
          created_at?: string
          email?: string | null
          id?: string
          internal_notes?: string | null
          name?: string
          phone?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      deletion_requests: {
        Row: {
          created_at: string
          email: string
          id: string
          kind: string
          note: string | null
          status: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          kind: string
          note?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          kind?: string
          note?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deletion_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_services: {
        Row: {
          business_id: string
          employee_id: string
          service_id: string
        }
        Insert: {
          business_id: string
          employee_id: string
          service_id: string
        }
        Update: {
          business_id?: string
          employee_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_services_employee_id_business_id_fkey"
            columns: ["employee_id", "business_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "employee_services_service_id_business_id_fkey"
            columns: ["service_id", "business_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      employees: {
        Row: {
          active: boolean
          business_id: string
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          active?: boolean
          business_id: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          business_id?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          appointment_id: string | null
          attempts: number
          business_id: string
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at: string
          dedupe_key: string
          error: string | null
          id: string
          locked_until: string | null
          payload: Json
          provider_message_id: string | null
          read_at: string | null
          recipient: string | null
          scheduled_for: string
          sent_at: string | null
          status: Database["public"]["Enums"]["notification_status"]
          type: string
          updated_at: string
        }
        Insert: {
          appointment_id?: string | null
          attempts?: number
          business_id: string
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          dedupe_key: string
          error?: string | null
          id?: string
          locked_until?: string | null
          payload?: Json
          provider_message_id?: string | null
          read_at?: string | null
          recipient?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          type: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          attempts?: number
          business_id?: string
          channel?: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          dedupe_key?: string
          error?: string | null
          id?: string
          locked_until?: string | null
          payload?: Json
          provider_message_id?: string | null
          read_at?: string | null
          recipient?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          created_at: string
          event_id: string
          id: string
          payload: Json
          payment_id: string | null
          provider: string
          signature_ok: boolean
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          payload: Json
          payment_id?: string | null
          provider: string
          signature_ok?: boolean
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          payload?: Json
          payment_id?: string | null
          provider?: string
          signature_ok?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          appointment_id: string
          business_id: string
          created_at: string
          id: string
          idempotency_key: string | null
          kind: Database["public"]["Enums"]["payment_kind"]
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          payment_url: string | null
          proof_path: string | null
          reference: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          amount: number
          appointment_id: string
          business_id: string
          created_at?: string
          id?: string
          idempotency_key?: string | null
          kind: Database["public"]["Enums"]["payment_kind"]
          method: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          payment_url?: string | null
          proof_path?: string | null
          reference?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount?: number
          appointment_id?: string
          business_id?: string
          created_at?: string
          id?: string
          idempotency_key?: string | null
          kind?: Database["public"]["Enums"]["payment_kind"]
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          payment_url?: string | null
          proof_path?: string | null
          reference?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_appointment_id_business_id_fkey"
            columns: ["appointment_id", "business_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          bank_instructions: string | null
          grace_days: number
          id: boolean
          require_business_approval: boolean
          support_contact: string | null
          updated_at: string
          updated_by: string | null
          warn_days: number
        }
        Insert: {
          bank_instructions?: string | null
          grace_days?: number
          id?: boolean
          require_business_approval?: boolean
          support_contact?: string | null
          updated_at?: string
          updated_by?: string | null
          warn_days?: number
        }
        Update: {
          bank_instructions?: string | null
          grace_days?: number
          id?: boolean
          require_business_approval?: boolean
          support_contact?: string | null
          updated_at?: string
          updated_by?: string | null
          warn_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          active: boolean
          business_id: string
          cancellation_policy: string | null
          created_at: string
          deposit_mode: Database["public"]["Enums"]["deposit_mode"]
          deposit_value: number
          description: string | null
          duration_minutes: number
          id: string
          name: string
          prep_minutes: number
          price: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          business_id: string
          cancellation_policy?: string | null
          created_at?: string
          deposit_mode?: Database["public"]["Enums"]["deposit_mode"]
          deposit_value?: number
          description?: string | null
          duration_minutes: number
          id?: string
          name: string
          prep_minutes?: number
          price: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          business_id?: string
          cancellation_policy?: string | null
          created_at?: string
          deposit_mode?: Database["public"]["Enums"]["deposit_mode"]
          deposit_value?: number
          description?: string | null
          duration_minutes?: number
          id?: string
          name?: string
          prep_minutes?: number
          price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payment_events: {
        Row: {
          created_at: string
          event_id: string
          id: string
          payload: Json
          payment_id: string | null
          provider: string
          signature_ok: boolean
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          payload: Json
          payment_id?: string | null
          provider: string
          signature_ok?: boolean
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          payload?: Json
          payment_id?: string | null
          provider?: string
          signature_ok?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "subscription_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payments: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          currency: string
          id: string
          idempotency_key: string | null
          method: string
          months: number
          plan_id: string
          provider: string
          provider_fee: number | null
          provider_ref: string | null
          reference: string | null
          reported_by: string | null
          status: string
          fee_source: string
          net_amount: number | null
          period_start: string | null
          period_end: string | null
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          amount: number
          business_id: string
          created_at?: string
          currency: string
          id?: string
          idempotency_key?: string | null
          method?: string
          months: number
          plan_id: string
          provider?: string
          provider_fee?: number | null
          provider_ref?: string | null
          reference?: string | null
          reported_by?: string | null
          status?: string
          fee_source?: string
          net_amount?: number | null
          period_start?: string | null
          period_end?: string | null
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          currency?: string
          id?: string
          idempotency_key?: string | null
          method?: string
          months?: number
          plan_id?: string
          provider?: string
          provider_ref?: string | null
          reference?: string | null
          reported_by?: string | null
          status?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          active: boolean
          code: string
          created_at: string
          features: Json
          id: string
          max_appointments_month: number | null
          max_employees: number | null
          name: string
          price_dop: number | null
          price_usd: number | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          features?: Json
          id?: string
          max_appointments_month?: number | null
          max_employees?: number | null
          name: string
          price_dop?: number | null
          price_usd?: number | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          features?: Json
          id?: string
          max_appointments_month?: number | null
          max_employees?: number | null
          name?: string
          price_dop?: number | null
          price_usd?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          business_id: string
          created_at: string
          current_period_end: string | null
          current_period_start: string
          id: string
          plan_id: string
          status: string
          updated_at: string
        }
        Insert: {
          business_id: string
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string
          id?: string
          plan_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string
          id?: string
          plan_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      support_requests: {
        Row: {
          admin_reply: string | null
          body: string
          business_id: string
          created_at: string
          id: string
          priority: boolean
          replied_at: string | null
          replied_by: string | null
          status: string
          subject: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          admin_reply?: string | null
          body: string
          business_id: string
          created_at?: string
          id?: string
          priority?: boolean
          replied_at?: string | null
          replied_by?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_reply?: string | null
          body?: string
          business_id?: string
          created_at?: string
          id?: string
          priority?: boolean
          replied_at?: string | null
          replied_by?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_requests_replied_by_fkey"
            columns: ["replied_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      time_off: {
        Row: {
          business_id: string
          created_at: string
          employee_id: string | null
          ends_at: string
          id: string
          kind: Database["public"]["Enums"]["time_off_kind"]
          reason: string | null
          starts_at: string
          updated_at: string
        }
        Insert: {
          business_id: string
          created_at?: string
          employee_id?: string | null
          ends_at: string
          id?: string
          kind?: Database["public"]["Enums"]["time_off_kind"]
          reason?: string | null
          starts_at: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          employee_id?: string | null
          ends_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["time_off_kind"]
          reason?: string | null
          starts_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_off_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_off_employee_id_business_id_fkey"
            columns: ["employee_id", "business_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          platform_role: Database["public"]["Enums"]["platform_role"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          platform_role?: Database["public"]["Enums"]["platform_role"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          platform_role?: Database["public"]["Enums"]["platform_role"]
          updated_at?: string
        }
        Relationships: []
      }
      working_hours: {
        Row: {
          created_at: string
          employee_id: string
          end_time: string
          id: string
          start_time: string
          updated_at: string
          weekday: number
        }
        Insert: {
          created_at?: string
          employee_id: string
          end_time: string
          id?: string
          start_time: string
          updated_at?: string
          weekday: number
        }
        Update: {
          created_at?: string
          employee_id?: string
          end_time?: string
          id?: string
          start_time?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "working_hours_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      consume_api_rate_limit: {
        Args: {
          p_key_hash: string
          p_limit: number
          p_scope: string
          p_window_seconds: number
        }
        Returns: boolean
      }
      _apply_subscription_payment: {
        Args: { p_id: string }
        Returns: undefined
      }
      _assert_superadmin: { Args: { p_actor: string }; Returns: undefined }
      _enqueue_customer_email: {
        Args: {
          p_appt: string
          p_dedupe: string
          p_extra?: Json
          p_scheduled?: string
          p_type: string
        }
        Returns: string
      }
      _enqueue_inapp: {
        Args: {
          p_appt: string
          p_business: string
          p_dedupe: string
          p_payload: Json
          p_type: string
        }
        Returns: undefined
      }
      _reschedule_reminders: { Args: { p_appt: string }; Returns: undefined }
      admin_assign_plan: {
        Args: {
          p_actor: string
          p_business: string
          p_period_end?: string
          p_plan: string
        }
        Returns: undefined
      }
      admin_register_subscription_payment: {
        Args: {
          p_actor: string
          p_amount: number
          p_business: string
          p_currency: string
          p_key: string
          p_months: number
          p_plan: string
          p_reference: string
          p_verified: boolean
        }
        Returns: {
          amount: number
          business_id: string
          created_at: string
          currency: string
          id: string
          idempotency_key: string | null
          method: string
          months: number
          plan_id: string
          provider: string
          provider_ref: string | null
          reference: string | null
          reported_by: string | null
          status: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "subscription_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_reply_support: {
        Args: {
          p_actor: string
          p_reply: string
          p_request: string
          p_status: string
        }
        Returns: undefined
      }
      admin_save_plan: {
        Args: {
          p_active: boolean
          p_actor: string
          p_features: Json
          p_max_appointments: number
          p_max_employees: number
          p_name: string
          p_plan: string
          p_price_dop: number
          p_price_usd: number
        }
        Returns: undefined
      }
      admin_set_business_status: {
        Args: {
          p_actor: string
          p_business: string
          p_reason?: string
          p_status: Database["public"]["Enums"]["business_status"]
        }
        Returns: undefined
      }
      admin_verify_subscription_payment: {
        Args: { p_actor: string; p_approve: boolean; p_payment: string }
        Returns: {
          amount: number
          business_id: string
          created_at: string
          currency: string
          id: string
          idempotency_key: string | null
          method: string
          months: number
          plan_id: string
          provider: string
          provider_ref: string | null
          reference: string | null
          reported_by: string | null
          status: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "subscription_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      appointment_payload: { Args: { p_appointment: string }; Returns: Json }
      assert_member: {
        Args: { p_actor: string; p_business: string; p_manager?: boolean }
        Returns: undefined
      }
      assert_slot_bookable: {
        Args: {
          p_business: string
          p_duration: number
          p_employee: string
          p_starts: string
        }
        Returns: undefined
      }
      business_plan: { Args: { p_business: string }; Returns: Json }
      change_appointment_status: {
        Args: {
          p_actor: string
          p_appointment: string
          p_reason?: string
          p_to: Database["public"]["Enums"]["appointment_status"]
        }
        Returns: {
          access_token: string
          business_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          deposit_required: number
          duration_minutes: number
          employee_id: string
          ends_at: string
          hold_expires_at: string | null
          id: string
          idempotency_key: string
          prep_minutes: number
          service_id: string | null
          service_name: string
          service_price: number
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "appointments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_notifications: {
        Args: { p_limit?: number }
        Returns: {
          appointment_id: string | null
          attempts: number
          business_id: string
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at: string
          dedupe_key: string
          error: string | null
          id: string
          locked_until: string | null
          payload: Json
          provider_message_id: string | null
          read_at: string | null
          recipient: string | null
          scheduled_for: string
          sent_at: string | null
          status: Database["public"]["Enums"]["notification_status"]
          type: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notifications"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      compute_deposit: {
        Args: {
          p_mode: Database["public"]["Enums"]["deposit_mode"]
          p_price: number
          p_value: number
        }
        Returns: number
      }
      confirm_if_deposit_paid: {
        Args: { p_appointment: string }
        Returns: undefined
      }
      create_appointment: {
        Args: {
          p_business_id: string
          p_created_by?: string
          p_customer_email: string
          p_customer_name: string
          p_customer_phone: string
          p_employee_id: string
          p_idempotency_key: string
          p_service_id: string
          p_starts_at: string
        }
        Returns: {
          access_token: string
          business_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          deposit_required: number
          duration_minutes: number
          employee_id: string
          ends_at: string
          hold_expires_at: string | null
          id: string
          idempotency_key: string
          prep_minutes: number
          service_id: string | null
          service_name: string
          service_price: number
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "appointments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_business: {
        Args: {
          p_category: string
          p_name: string
          p_slug: string
          p_timezone?: string
        }
        Returns: {
          address: string | null
          brand_color: string | null
          category: string
          cover_path: string | null
          created_at: string
          description: string | null
          id: string
          logo_path: string | null
          maps_url: string | null
          name: string
          phone: string | null
          slug: string
          status: Database["public"]["Enums"]["business_status"]
          status_reason: string | null
          tagline: string | null
          timezone: string
          updated_at: string
          whatsapp: string | null
        }
        SetofOptions: {
          from: "*"
          to: "businesses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_support_request: {
        Args: {
          p_actor: string
          p_body: string
          p_business: string
          p_subject: string
        }
        Returns: {
          admin_reply: string | null
          body: string
          business_id: string
          created_at: string
          id: string
          priority: boolean
          replied_at: string | null
          replied_by: string | null
          status: string
          subject: string
          updated_at: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "support_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_cancel_appointment: {
        Args: { p_reason?: string; p_token: string }
        Returns: {
          access_token: string
          business_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          deposit_required: number
          duration_minutes: number
          employee_id: string
          ends_at: string
          hold_expires_at: string | null
          id: string
          idempotency_key: string
          prep_minutes: number
          service_id: string | null
          service_name: string
          service_price: number
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "appointments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_reschedule_appointment: {
        Args: { p_new_employee?: string; p_new_start: string; p_token: string }
        Returns: {
          access_token: string
          business_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          deposit_required: number
          duration_minutes: number
          employee_id: string
          ends_at: string
          hold_expires_at: string | null
          id: string
          idempotency_key: string
          prep_minutes: number
          service_id: string | null
          service_name: string
          service_price: number
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "appointments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_set_email_pref: {
        Args: { p_accepts: boolean; p_token: string }
        Returns: undefined
      }
      enqueue_payment_link_email: {
        Args: { p_actor: string; p_key: string; p_payment: string }
        Returns: string
      }
      enqueue_reschedule_request: {
        Args: { p_actor: string; p_appointment: string; p_key: string }
        Returns: string
      }
      enqueue_subscription_notices: { Args: never; Returns: number }
      expire_pending_appointments: { Args: never; Returns: number }
      get_public_available_slots: {
        Args: {
          p_business_slug: string
          p_employee_id: string
          p_local_date: string
          p_service_id: string
        }
        Returns: {
          slot_start: string
        }[]
      }
      is_manager: { Args: { bid: string }; Returns: boolean }
      is_member: { Args: { bid: string }; Returns: boolean }
      is_owner: { Args: { bid: string }; Returns: boolean }
      is_superadmin: { Args: never; Returns: boolean }
      onboard_business: {
        Args: { p_data: Json; p_user_id: string }
        Returns: string
      }
      record_payment: {
        Args: {
          p_actor: string
          p_amount: number
          p_appointment: string
          p_idempotency_key: string
          p_kind: Database["public"]["Enums"]["payment_kind"]
          p_method: Database["public"]["Enums"]["payment_method"]
          p_notes: string
          p_reference: string
          p_verified: boolean
        }
        Returns: {
          amount: number
          appointment_id: string
          business_id: string
          created_at: string
          id: string
          idempotency_key: string | null
          kind: Database["public"]["Enums"]["payment_kind"]
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          payment_url: string | null
          proof_path: string | null
          reference: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_payment_link: {
        Args: {
          p_actor: string
          p_amount: number
          p_appointment: string
          p_idempotency_key?: string
          p_url: string
        }
        Returns: {
          amount: number
          appointment_id: string
          business_id: string
          created_at: string
          id: string
          idempotency_key: string | null
          kind: Database["public"]["Enums"]["payment_kind"]
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          payment_url: string | null
          proof_path: string | null
          reference: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      replace_working_hours: {
        Args: { p_actor: string; p_employee: string; p_segments: Json }
        Returns: undefined
      }
      report_subscription_payment: {
        Args: {
          p_actor: string
          p_business: string
          p_currency: string
          p_key: string
          p_months: number
          p_plan: string
          p_reference: string
        }
        Returns: {
          amount: number
          business_id: string
          created_at: string
          currency: string
          id: string
          idempotency_key: string | null
          method: string
          months: number
          plan_id: string
          provider: string
          provider_ref: string | null
          reference: string | null
          reported_by: string | null
          status: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "subscription_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reschedule_appointment: {
        Args: {
          p_actor: string
          p_appointment: string
          p_new_employee?: string
          p_new_start: string
          p_reason?: string
        }
        Returns: {
          access_token: string
          business_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          deposit_required: number
          duration_minutes: number
          employee_id: string
          ends_at: string
          hold_expires_at: string | null
          id: string
          idempotency_key: string
          prep_minutes: number
          service_id: string | null
          service_name: string
          service_price: number
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "appointments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_platform_settings: {
        Args: {
          p_actor: string
          p_bank: string
          p_grace: number
          p_require_approval: boolean
          p_support_contact: string
          p_warn: number
        }
        Returns: undefined
      }
      set_employee_services: {
        Args: { p_actor: string; p_employee: string; p_services: string[] }
        Returns: undefined
      }
      set_service_employees: {
        Args: { p_actor: string; p_employees: string[]; p_service: string }
        Returns: undefined
      }
      submit_transfer_reference: {
        Args: {
          p_amount: number
          p_idempotency_key: string
          p_proof_path: string
          p_reference: string
          p_token: string
        }
        Returns: {
          amount: number
          appointment_id: string
          business_id: string
          created_at: string
          id: string
          idempotency_key: string | null
          kind: Database["public"]["Enums"]["payment_kind"]
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          payment_url: string | null
          proof_path: string | null
          reference: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      switch_to_free_plan: {
        Args: { p_actor: string; p_business: string }
        Returns: undefined
      }
      verified_paid: { Args: { p_appointment: string }; Returns: number }
      verify_payment: {
        Args: { p_actor: string; p_approve: boolean; p_payment: string }
        Returns: {
          amount: number
          appointment_id: string
          business_id: string
          created_at: string
          id: string
          idempotency_key: string | null
          kind: Database["public"]["Enums"]["payment_kind"]
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          payment_url: string | null
          proof_path: string | null
          reference: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      appointment_status:
        | "pending_payment"
        | "confirmed"
        | "cancelled"
        | "completed"
        | "no_show"
        | "expired"
      business_role: "owner" | "admin" | "staff"
      business_status: "pending" | "active" | "suspended"
      deposit_mode: "none" | "fixed" | "percent" | "full"
      notification_channel: "email" | "whatsapp" | "in_app"
      notification_status: "queued" | "sent" | "failed" | "skipped"
      payment_kind: "deposit" | "balance" | "full" | "refund"
      payment_method:
        | "cash"
        | "card_pos"
        | "bank_transfer"
        | "payment_link"
        | "azul"
        | "cardnet"
        | "paypal"
      payment_status: "pending" | "verified" | "rejected" | "refunded"
      platform_role: "superadmin" | "user"
      time_off_kind: "vacation" | "holiday" | "block"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      appointment_status: [
        "pending_payment",
        "confirmed",
        "cancelled",
        "completed",
        "no_show",
        "expired",
      ],
      business_role: ["owner", "admin", "staff"],
      business_status: ["pending", "active", "suspended"],
      deposit_mode: ["none", "fixed", "percent", "full"],
      notification_channel: ["email", "whatsapp", "in_app"],
      notification_status: ["queued", "sent", "failed", "skipped"],
      payment_kind: ["deposit", "balance", "full", "refund"],
      payment_method: [
        "cash",
        "card_pos",
        "bank_transfer",
        "payment_link",
        "azul",
        "cardnet",
        "paypal",
      ],
      payment_status: ["pending", "verified", "rejected", "refunded"],
      platform_role: ["superadmin", "user"],
      time_off_kind: ["vacation", "holiday", "block"],
    },
  },
} as const
