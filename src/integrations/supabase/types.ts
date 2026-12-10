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
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      festival_shows: {
        Row: {
          id: string
          title: string
          description: string | null
          starts_at: string
          duration_minutes: number | null
          venue: string
          age_recommendation: string | null
          price: string | null
          capacity: number
          max_per_reservation: number
          status: "draft" | "published"
          booking_open: boolean
          cancelled_at: string | null
          archived_at: string | null
          image_path: string | null
          image_size: number | null
          image_width: number | null
          image_height: number | null
          image_updated_at: string | null
          created_at: string
          updated_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          title: string
          description?: string | null
          starts_at: string
          duration_minutes?: number | null
          venue: string
          age_recommendation?: string | null
          price?: string | null
          capacity: number
          max_per_reservation?: number
          status?: "draft" | "published"
          booking_open?: boolean
          cancelled_at?: string | null
          archived_at?: string | null
          image_path?: string | null
          image_size?: number | null
          image_width?: number | null
          image_height?: number | null
          image_updated_at?: string | null
          created_at?: string
          updated_at?: string
          created_by?: string | null
        }
        Update: {
          id?: string
          title?: string
          description?: string | null
          starts_at?: string
          duration_minutes?: number | null
          venue?: string
          age_recommendation?: string | null
          price?: string | null
          capacity?: number
          max_per_reservation?: number
          status?: "draft" | "published"
          booking_open?: boolean
          cancelled_at?: string | null
          archived_at?: string | null
          image_path?: string | null
          image_size?: number | null
          image_width?: number | null
          image_height?: number | null
          image_updated_at?: string | null
          created_at?: string
          updated_at?: string
          created_by?: string | null
        }
        Relationships: []
      }
      festival_reservations: {
        Row: {
          id: string
          show_id: string
          reservation_number: string
          contact_first_name: string
          contact_last_name: string
          contact_email: string
          contact_city: string
          contact_nickname: string | null
          profile_id: string | null
          created_by_admin: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          show_id: string
          reservation_number: string
          contact_first_name: string
          contact_last_name: string
          contact_email: string
          contact_city: string
          contact_nickname?: string | null
          profile_id?: string | null
          created_by_admin?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          show_id?: string
          reservation_number?: string
          contact_first_name?: string
          contact_last_name?: string
          contact_email?: string
          contact_city?: string
          contact_nickname?: string | null
          profile_id?: string | null
          created_by_admin?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "festival_reservations_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "festival_shows"
            referencedColumns: ["id"]
          },
        ]
      }
      festival_spectators: {
        Row: {
          id: string
          reservation_id: string
          show_id: string
          first_name: string
          last_name: string
          kind: "adult" | "child"
          child_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          reservation_id: string
          show_id: string
          first_name: string
          last_name: string
          kind: "adult" | "child"
          child_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          reservation_id?: string
          show_id?: string
          first_name?: string
          last_name?: string
          kind?: "adult" | "child"
          child_id?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "festival_spectators_reservation_id_show_id_fkey"
            columns: ["reservation_id", "show_id"]
            isOneToOne: false
            referencedRelation: "festival_reservations"
            referencedColumns: ["id", "show_id"]
          },
          {
            foreignKeyName: "festival_spectators_show_id_fkey"
            columns: ["show_id"]
            isOneToOne: false
            referencedRelation: "festival_shows"
            referencedColumns: ["id"]
          },
        ]
      }
      festival_storage_cleanup: {
        Row: {
          path: string
          reason: string
          attempts: number
          last_error: string | null
          created_at: string
          last_attempt_at: string | null
        }
        Insert: {
          path: string
          reason: string
          attempts?: number
          last_error?: string | null
          created_at?: string
          last_attempt_at?: string | null
        }
        Update: {
          path?: string
          reason?: string
          attempts?: number
          last_error?: string | null
          created_at?: string
          last_attempt_at?: string | null
        }
        Relationships: []
      }
      festival_emailings: {
        Row: {
          id: string
          show_id: string
          subject: string
          recipients: number
          sent: number
          failed: number
          created_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          show_id: string
          subject: string
          recipients?: number
          sent?: number
          failed?: number
          created_at?: string
          created_by?: string | null
        }
        Update: {
          id?: string
          show_id?: string
          subject?: string
          recipients?: number
          sent?: number
          failed?: number
          created_at?: string
          created_by?: string | null
        }
        Relationships: []
      }
      festival_program_pages: {
        Row: {
          id: string
          sort_order: number
          image_path: string
          image_size: number | null
          image_width: number | null
          image_height: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          sort_order?: number
          image_path: string
          image_size?: number | null
          image_width?: number | null
          image_height?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          sort_order?: number
          image_path?: string
          image_size?: number | null
          image_width?: number | null
          image_height?: number | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      authorized_emails: {
        Row: {
          created_at: string
          email: string
          email_lower: string | null
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          email_lower?: string | null
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          email_lower?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      available_holiday_periods: {
        Row: {
          created_at: string
          end_date: string
          id: string
          max_participants_kindergarten: number
          max_participants_primary: number
          max_participants_teen: number
          name: string
          start_date: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          max_participants_kindergarten?: number
          max_participants_primary?: number
          max_participants_teen?: number
          name: string
          start_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          max_participants_kindergarten?: number
          max_participants_primary?: number
          max_participants_teen?: number
          name?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      available_wednesdays: {
        Row: {
          created_at: string
          date: string
          id: string
          max_participants_kindergarten: number
          max_participants_primary: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          date: string
          id?: string
          max_participants_kindergarten?: number
          max_participants_primary?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          max_participants_kindergarten?: number
          max_participants_primary?: number
          updated_at?: string
        }
        Relationships: []
      }
      children: {
        Row: {
          created_at: string
          first_name: string
          id: string
          last_name: string
          profile_id: string
          school_class: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          first_name: string
          id?: string
          last_name: string
          profile_id: string
          school_class: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          first_name?: string
          id?: string
          last_name?: string
          profile_id?: string
          school_class?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "children_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "children_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_emails"
            referencedColumns: ["id"]
          },
        ]
      }
      closed_periods: {
        Row: {
          created_at: string
          end_date: string
          id: string
          reason: string
          start_date: string
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          reason: string
          start_date: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          reason?: string
          start_date?: string
        }
        Relationships: []
      }
      global_settings: {
        Row: {
          created_at: string
          festival_program_enabled: boolean
          hide_rdv_page: boolean
          hide_wednesday_reservations: boolean
          id: string
          updated_at: string
          waitlist_cutoff_hours: number
          waitlist_enabled: boolean
        }
        Insert: {
          created_at?: string
          festival_program_enabled?: boolean
          hide_rdv_page?: boolean
          hide_wednesday_reservations?: boolean
          id?: string
          updated_at?: string
          waitlist_cutoff_hours?: number
          waitlist_enabled?: boolean
        }
        Update: {
          created_at?: string
          festival_program_enabled?: boolean
          hide_rdv_page?: boolean
          hide_wednesday_reservations?: boolean
          id?: string
          updated_at?: string
          waitlist_cutoff_hours?: number
          waitlist_enabled?: boolean
        }
        Relationships: []
      }
      holiday_allowed_classes: {
        Row: {
          created_at: string
          holiday_period_id: string | null
          id: string
          school_class: string
        }
        Insert: {
          created_at?: string
          holiday_period_id?: string | null
          id?: string
          school_class: string
        }
        Update: {
          created_at?: string
          holiday_period_id?: string | null
          id?: string
          school_class?: string
        }
        Relationships: [
          {
            foreignKeyName: "holiday_allowed_classes_holiday_period_id_fkey"
            columns: ["holiday_period_id"]
            isOneToOne: false
            referencedRelation: "available_holiday_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holiday_allowed_classes_holiday_period_id_fkey"
            columns: ["holiday_period_id"]
            isOneToOne: false
            referencedRelation: "holiday_period_dates"
            referencedColumns: ["period_id"]
          },
        ]
      }
      holiday_period_class_mappings: {
        Row: {
          category: string
          created_at: string
          holiday_period_id: string
          id: string
          school_class: string
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          holiday_period_id: string
          id?: string
          school_class: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          holiday_period_id?: string
          id?: string
          school_class?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "holiday_period_class_mappings_holiday_period_id_fkey"
            columns: ["holiday_period_id"]
            isOneToOne: false
            referencedRelation: "available_holiday_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holiday_period_class_mappings_holiday_period_id_fkey"
            columns: ["holiday_period_id"]
            isOneToOne: false
            referencedRelation: "holiday_period_dates"
            referencedColumns: ["period_id"]
          },
        ]
      }
      holiday_reservations: {
        Row: {
          child_id: string
          created_at: string
          early_dropoff: boolean | null
          id: string
          period_id: string
          reservation_date: string
          reservation_number: string
          status: string | null
          updated_at: string
          without_meal: boolean | null
        }
        Insert: {
          child_id: string
          created_at?: string
          early_dropoff?: boolean | null
          id?: string
          period_id: string
          reservation_date: string
          reservation_number: string
          status?: string | null
          updated_at?: string
          without_meal?: boolean | null
        }
        Update: {
          child_id?: string
          created_at?: string
          early_dropoff?: boolean | null
          id?: string
          period_id?: string
          reservation_date?: string
          reservation_number?: string
          status?: string | null
          updated_at?: string
          without_meal?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "holiday_reservations_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holiday_reservations_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "available_holiday_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holiday_reservations_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "holiday_period_dates"
            referencedColumns: ["period_id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          data: Json
          email_attempts: number
          email_error: string | null
          email_sent_at: string | null
          email_status: string
          push_claimed_at: string | null
          push_sent_at: string | null
          push_status: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          data?: Json
          email_attempts?: number
          email_error?: string | null
          email_sent_at?: string | null
          email_status?: string
          push_claimed_at?: string | null
          push_sent_at?: string | null
          push_status?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          data?: Json
          email_attempts?: number
          email_error?: string | null
          email_sent_at?: string | null
          email_status?: string
          push_claimed_at?: string | null
          push_sent_at?: string | null
          push_status?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          accepted_cgu: boolean
          automatic_payment: boolean
          created_at: string
          first_name: string | null
          hide_rdv_access: boolean | null
          hide_wednesday_access: boolean | null
          id: string
          is_closed: boolean | null
          is_waiting: boolean | null
          last_name: string | null
          updated_at: string
        }
        Insert: {
          accepted_cgu?: boolean
          automatic_payment?: boolean
          created_at?: string
          first_name?: string | null
          hide_rdv_access?: boolean | null
          hide_wednesday_access?: boolean | null
          id: string
          is_closed?: boolean | null
          is_waiting?: boolean | null
          last_name?: string | null
          updated_at?: string
        }
        Update: {
          accepted_cgu?: boolean
          automatic_payment?: boolean
          created_at?: string
          first_name?: string | null
          hide_rdv_access?: boolean | null
          hide_wednesday_access?: boolean | null
          id?: string
          is_closed?: boolean | null
          is_waiting?: boolean | null
          last_name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      rdv: {
        Row: {
          created_at: string
          date: string
          heure_debut: string
          heure_fin: string
          id: string
          motifs: string[] | null
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          date: string
          heure_debut: string
          heure_fin: string
          id?: string
          motifs?: string[] | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          heure_debut?: string
          heure_fin?: string
          id?: string
          motifs?: string[] | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      school_class: {
        Row: {
          category: string
          created_at: string
          id: string
          level: number
          name: string
          order: number | null
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          level: number
          name: string
          order?: number | null
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          level?: number
          name?: string
          order?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      school_class_categories: {
        Row: {
          category: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          email: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      waitlist_entries: {
        Row: {
          booked_at: string | null
          cancelled_at: string | null
          child_id: string
          class_group: Database["public"]["Enums"]["school_class_group"]
          created_at: string
          created_by: string | null
          date: string
          early_dropoff: boolean
          id: string
          kind: string
          period_id: string | null
          reservation_id: string | null
          status: string
          wednesday_id: string | null
          without_meal: boolean
        }
        Insert: {
          booked_at?: string | null
          cancelled_at?: string | null
          child_id: string
          class_group: Database["public"]["Enums"]["school_class_group"]
          created_at?: string
          created_by?: string | null
          date: string
          early_dropoff?: boolean
          id?: string
          kind: string
          period_id?: string | null
          reservation_id?: string | null
          status?: string
          wednesday_id?: string | null
          without_meal?: boolean
        }
        Update: {
          booked_at?: string | null
          cancelled_at?: string | null
          child_id?: string
          class_group?: Database["public"]["Enums"]["school_class_group"]
          created_at?: string
          created_by?: string | null
          date?: string
          early_dropoff?: boolean
          id?: string
          kind?: string
          period_id?: string | null
          reservation_id?: string | null
          status?: string
          wednesday_id?: string | null
          without_meal?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_entries_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      wednesday_allowed_classes: {
        Row: {
          created_at: string
          id: string
          school_class: string
          wednesday_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          school_class: string
          wednesday_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          school_class?: string
          wednesday_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wednesday_allowed_classes_wednesday_id_fkey"
            columns: ["wednesday_id"]
            isOneToOne: false
            referencedRelation: "available_wednesdays"
            referencedColumns: ["id"]
          },
        ]
      }
      wednesday_reservations: {
        Row: {
          child_id: string
          created_at: string
          early_dropoff: boolean | null
          id: string
          reservation_number: string
          status: string | null
          updated_at: string
          wednesday_id: string
          without_meal: boolean | null
        }
        Insert: {
          child_id: string
          created_at?: string
          early_dropoff?: boolean | null
          id?: string
          reservation_number: string
          status?: string | null
          updated_at?: string
          wednesday_id: string
          without_meal?: boolean | null
        }
        Update: {
          child_id?: string
          created_at?: string
          early_dropoff?: boolean | null
          id?: string
          reservation_number?: string
          status?: string | null
          updated_at?: string
          wednesday_id?: string
          without_meal?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "wednesday_reservations_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wednesday_reservations_wednesday_id_fkey"
            columns: ["wednesday_id"]
            isOneToOne: false
            referencedRelation: "available_wednesdays"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      holiday_period_dates: {
        Row: {
          period_id: string | null
          reservation_date: string | null
        }
        Relationships: []
      }
      holiday_reservations_count_by_group: {
        Row: {
          class_group: Database["public"]["Enums"]["school_class_group"] | null
          period_id: string | null
          reservation_count: number | null
          reservation_date: string | null
        }
        Relationships: [
          {
            foreignKeyName: "holiday_reservations_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "available_holiday_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holiday_reservations_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "holiday_period_dates"
            referencedColumns: ["period_id"]
          },
        ]
      }
      holiday_reservations_with_children: {
        Row: {
          child_id: string | null
          children: Json | null
          created_at: string | null
          early_dropoff: boolean | null
          id: string | null
          period_id: string | null
          reservation_date: string | null
          reservation_number: string | null
          status: string | null
          updated_at: string | null
          without_meal: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "holiday_reservations_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holiday_reservations_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "available_holiday_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holiday_reservations_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "holiday_period_dates"
            referencedColumns: ["period_id"]
          },
        ]
      }
      holiday_spots_available: {
        Row: {
          available_spots: number | null
          class_group: Database["public"]["Enums"]["school_class_group"] | null
          max_capacity: number | null
          period_id: string | null
          reservation_date: string | null
          reserved_count: number | null
        }
        Relationships: [
          {
            foreignKeyName: "holiday_reservations_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "available_holiday_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holiday_reservations_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "holiday_period_dates"
            referencedColumns: ["period_id"]
          },
        ]
      }
      profiles_with_emails: {
        Row: {
          accepted_cgu: boolean | null
          automatic_payment: boolean | null
          created_at: string | null
          email: string | null
          first_name: string | null
          id: string | null
          is_closed: boolean | null
          is_waiting: boolean | null
          last_name: string | null
          updated_at: string | null
        }
        Relationships: []
      }
      wednesday_reservations_with_children: {
        Row: {
          child_id: string | null
          children: Json | null
          created_at: string | null
          early_dropoff: boolean | null
          id: string | null
          reservation_number: string | null
          status: string | null
          updated_at: string | null
          wednesday_id: string | null
          without_meal: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "wednesday_reservations_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wednesday_reservations_wednesday_id_fkey"
            columns: ["wednesday_id"]
            isOneToOne: false
            referencedRelation: "available_wednesdays"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      check_holiday_spots_available: {
        Args: {
          p_child_school_class: string
          p_period_id: string
          p_reservation_date: string
        }
        Returns: number
      }
      check_wednesday_spots_available: {
        Args: { child_school_class: string; wednesday_id: string }
        Returns: boolean
      }
      check_wednesday_spots_remaining: {
        Args: { child_school_class: string; wednesday_id: string }
        Returns: number
      }
      get_profiles_with_reservations: {
        Args: { has_reservations: boolean }
        Returns: string[]
      }
      get_school_class_group: {
        Args: { school_class: string }
        Returns: Database["public"]["Enums"]["school_class_group"]
      }
      get_school_class_group_for_period: {
        Args: { p_period_id: string; p_school_class: string }
        Returns: Database["public"]["Enums"]["school_class_group"]
      }
      get_user_emails: {
        Args: { user_ids: string[] }
        Returns: {
          email: string
          id: string
        }[]
      }
      is_admin: { Args: { user_id: string }; Returns: boolean }
      book_wednesday: {
        Args: {
          p_child_id: string
          p_wednesday_id: string
          p_without_meal?: boolean
          p_early_dropoff?: boolean
          p_reservation_number?: string
        }
        Returns: Json
      }
      book_holiday_day: {
        Args: {
          p_child_id: string
          p_period_id: string
          p_date: string
          p_without_meal?: boolean
          p_early_dropoff?: boolean
          p_reservation_number?: string
        }
        Returns: Json
      }
      join_waitlist: {
        Args: {
          p_child_id: string
          p_kind: string
          p_target_id: string
          p_date?: string
          p_without_meal?: boolean
          p_early_dropoff?: boolean
        }
        Returns: Json
      }
      leave_waitlist: { Args: { p_entry_id: string }; Returns: boolean }
      get_waitlist: {
        Args: { p_include_past?: boolean }
        Returns: {
          id: string
          kind: string
          child_id: string
          child_first_name: string
          child_last_name: string
          school_class: string
          parent_id: string | null
          parent_first_name: string | null
          parent_last_name: string | null
          wednesday_id: string | null
          period_id: string | null
          period_name: string | null
          date: string
          class_group: Database["public"]["Enums"]["school_class_group"]
          without_meal: boolean
          early_dropoff: boolean
          status: string
          position: number | null
          created_at: string
          booked_at: string | null
          reservation_id: string | null
        }[]
      }
      admin_process_waitlist: {
        Args: { p_kind: string; p_target_id: string; p_date: string }
        Returns: number
      }
      mark_notifications_read: { Args: { p_ids?: string[] }; Returns: number }
      is_email_authorized: { Args: { p_email: string }; Returns: boolean }
      waitlist_is_open: { Args: { p_date: string }; Returns: boolean }
      admin_publish_notification: {
        Args: { p_title: string; p_body: string; p_link?: string | null; p_audience?: string }
        Returns: { announcement_id: string; recipients: number }[]
      }
      admin_list_announcements: {
        Args: Record<PropertyKey, never>
        Returns: {
          announcement_id: string
          title: string
          body: string
          link: string | null
          audience: string
          created_at: string
          recipients: number
          read_count: number
        }[]
      }
      admin_delete_announcement: { Args: { p_announcement_id: string }; Returns: number }
      cancel_wednesday_reservation: { Args: { p_reservation_id: string }; Returns: Json }
      wednesday_cancel_deadline: { Args: { p_date: string }; Returns: string }
      register_push_subscription: {
        Args: { p_endpoint: string; p_p256dh: string; p_auth: string; p_user_agent?: string | null }
        Returns: undefined
      }
      unregister_push_subscription: { Args: { p_endpoint: string }; Returns: undefined }
      festival_public_shows: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          title: string
          description: string | null
          starts_at: string
          duration_minutes: number | null
          venue: string
          age_recommendation: string | null
          price: string | null
          capacity: number
          max_per_reservation: number
          image_path: string | null
          image_width: number | null
          image_height: number | null
          remaining: number
          state: string
        }[]
      }
      festival_has_public_shows: { Args: Record<PropertyKey, never>; Returns: boolean }
      festival_book: {
        Args: {
          p_show_id: string
          p_contact_first_name: string
          p_contact_last_name: string
          p_contact_email: string
          p_contact_city: string
          p_spectators: Json
          p_contact_nickname?: string
        }
        Returns: { reservation_id: string; reservation_number: string; remaining: number }[]
      }
      festival_my_reservations: {
        Args: Record<PropertyKey, never>
        Returns: {
          reservation_id: string
          reservation_number: string
          created_at: string
          show_id: string
          show_title: string
          starts_at: string
          venue: string
          show_state: string
          spectators: Json
        }[]
      }
      festival_admin_shows: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          title: string
          description: string | null
          starts_at: string
          duration_minutes: number | null
          venue: string
          age_recommendation: string | null
          price: string | null
          capacity: number
          max_per_reservation: number
          status: "draft" | "published"
          booking_open: boolean
          cancelled_at: string | null
          archived_at: string | null
          image_path: string | null
          image_size: number | null
          image_width: number | null
          image_height: number | null
          image_updated_at: string | null
          created_at: string
          updated_at: string
          reservations: number
          spectators: number
          adults: number
          children: number
          remaining: number
          state: string
          last_emailing_at: string | null
        }[]
      }
      festival_deletion_summary: {
        Args: { p_show_ids: string[] }
        Returns: {
          show_id: string
          title: string
          starts_at: string
          reservations: number
          spectators: number
          adults: number
          children: number
          contacts: number
          cities: number
          image_path: string | null
          image_size: number | null
        }[]
      }
      festival_delete_shows: {
        Args: { p_show_ids: string[] }
        Returns: {
          deleted_shows: number
          deleted_reservations: number
          deleted_spectators: number
          queued_paths: string[]
        }[]
      }
      festival_delete_spectators: {
        Args: { p_spectator_ids: string[] }
        Returns: { deleted_spectators: number; deleted_reservations: number }[]
      }
      festival_delete_reservations: {
        Args: { p_reservation_ids: string[] }
        Returns: { deleted_spectators: number; deleted_reservations: number }[]
      }
      festival_clear_show_spectators: {
        Args: { p_show_ids: string[] }
        Returns: { deleted_spectators: number; deleted_reservations: number }[]
      }
      festival_duplicate_show: { Args: { p_show_id: string }; Returns: string }
      festival_set_show_image: {
        Args: { p_show_id: string; p_path: string; p_size: number; p_width: number; p_height: number }
        Returns: string | null
      }
      festival_storage_files: {
        Args: Record<PropertyKey, never>
        Returns: {
          name: string
          size: number
          created_at: string
          show_id: string | null
          show_title: string | null
          show_archived: boolean | null
          in_use: boolean
          pending_cleanup: boolean
          cleanup_attempts: number
          cleanup_error: string | null
          /** Numéro de la page du programme papier qui utilise ce fichier */
          program_page: number | null
        }[]
      }
      festival_queue_orphans: { Args: { p_paths: string[] }; Returns: string[] }
      festival_cleanup_pending: {
        Args: Record<PropertyKey, never>
        Returns: {
          path: string
          reason: string
          attempts: number
          last_error: string | null
          created_at: string
        }[]
      }
      festival_cleanup_report: { Args: { p_paths: string[]; p_error?: string | null }; Returns: string[] }
      festival_emailing_recipients: {
        Args: { p_show_id: string }
        Returns: { email: string; first_name: string; last_name: string }[]
      }
      festival_program_enabled: { Args: Record<PropertyKey, never>; Returns: boolean }
      festival_program_visible: { Args: Record<PropertyKey, never>; Returns: boolean }
      festival_program_pages_public: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          page_number: number
          image_path: string
          image_width: number | null
          image_height: number | null
        }[]
      }
      festival_program_add_page: {
        Args: { p_path: string; p_size: number; p_width: number; p_height: number }
        Returns: string
      }
      festival_program_set_page_image: {
        Args: { p_page_id: string; p_path: string; p_size: number; p_width: number; p_height: number }
        Returns: string
      }
      festival_program_reorder: { Args: { p_page_ids: string[] }; Returns: undefined }
      festival_program_delete_pages: { Args: { p_page_ids: string[] }; Returns: string[] }
    }
    Enums: {
      school_class_group: "kindergarten" | "primary" | "teen"
      user_role: "admin" | "user"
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
      school_class_group: ["kindergarten", "primary", "teen"],
      user_role: ["admin", "user"],
    },
  },
} as const
