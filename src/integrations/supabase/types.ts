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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      day_plans: {
        Row: {
          deleted_at: string | null
          entity_key: string
          id: string
          kitchen_owner: string
          payload: NonNullable<Json>
          people: string
          plan_date: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          people?: string
          plan_date?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          people?: string
          plan_date?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      kitchen_data: {
        Row: {
          data: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      kitchen_groups: {
        Row: {
          code: string
          created_at: string
          id: string
          name: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          name?: string
          owner_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
        }
        Relationships: []
      }
      kitchen_members: {
        Row: {
          access_expires_at: string | null
          email: string
          group_id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_expires_at?: string | null
          email?: string
          group_id: string
          joined_at?: string
          user_id: string
        }
        Update: {
          access_expires_at?: string | null
          email?: string
          group_id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kitchen_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "kitchen_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      kitchen_sync_receipts: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kitchen_owner: string
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id: string
          kitchen_owner?: string
          result?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kitchen_owner?: string
          result?: NonNullable<Json>
        }
        Relationships: []
      }
      login_attempts: {
        Row: {
          blocked_until: string | null
          failures: number
          key: string
          strikes: number
          updated_at: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          blocked_until?: string | null
          failures?: number
          key: string
          strikes?: number
          updated_at?: string
          window_start?: string
        }
        Update: {
          blocked_until?: string | null
          failures?: number
          key?: string
          strikes?: number
          updated_at?: string
          window_start?: string
        }
        Relationships: []
      }
      productions: {
        Row: {
          deleted_at: string | null
          entity_key: string
          id: string
          kitchen_owner: string
          payload: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      products: {
        Row: {
          deleted_at: string | null
          entity_key: string
          id: string
          kitchen_owner: string
          payload: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      purchase_cycles: {
        Row: {
          deleted_at: string | null
          entity_key: string
          id: string
          kitchen_owner: string
          payload: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string | null
          entity_key: string
          id?: string
          kitchen_owner: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      purchase_invoices: {
        Row: {
          deleted_at: string | null
          entity_key: string
          id: string
          kitchen_owner: string
          payload: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string | null
          entity_key: string
          id?: string
          kitchen_owner: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      recipe_ingredients: {
        Row: {
          deleted_at: string | null
          entity_key: string
          id: string
          kitchen_owner: string
          payload: NonNullable<Json>
          position: number
          recipe_id: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          position?: number
          recipe_id?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          position?: number
          recipe_id?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      recipes: {
        Row: {
          deleted_at: string | null
          entity_key: string
          id: string
          kitchen_owner: string
          payload: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      stock_entries: {
        Row: {
          deleted_at: string | null
          entity_key: string
          id: string
          kitchen_owner: string
          payload: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string
          entity_key: string
          id: string
          kind: string
          kitchen_owner: string
          note: string | null
          product_id: string
          product_key: string
          product_name: string
          qty_purchase_unit: number
          task_id: string | null
          task_key: string | null
          unit: string
          stock_movement_row: Json | null
        }
        ComputedFields: "stock_movement_row"
        Insert: {
          created_at?: string
          created_by?: string
          entity_key: string
          id?: string
          kind: string
          kitchen_owner?: string
          note?: string | null
          product_id: string
          product_key?: string
          product_name?: string
          qty_purchase_unit: number
          task_id?: string | null
          task_key?: string | null
          unit?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          entity_key?: string
          id?: string
          kind?: string
          kitchen_owner?: string
          note?: string | null
          product_id?: string
          product_key?: string
          product_name?: string
          qty_purchase_unit?: number
          task_id?: string | null
          task_key?: string | null
          unit?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          deleted_at: string | null
          entity_key: string
          id: string
          kitchen_owner: string
          payload: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          deleted_at?: string | null
          entity_key?: string
          id?: string
          kitchen_owner?: string
          payload?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      team_access_credentials: {
        Row: {
          created_at: string
          expires_at: string
          group_id: string
          id: string
          password_ciphertext: string
          section: string
          updated_at: string
          user_id: string | null
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          group_id: string
          id?: string
          password_ciphertext: string
          section: string
          updated_at?: string
          user_id?: string | null
          username: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          group_id?: string
          id?: string
          password_ciphertext?: string
          section?: string
          updated_at?: string
          user_id?: string | null
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_access_credentials_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "kitchen_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      usernames: {
        Row: {
          created_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
          username: string
        }
        Update: {
          created_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_delete_group: { Args: { _group_id: string }; Returns: undefined }
      admin_delete_user: { Args: { _user_id: string }; Returns: undefined }
      admin_list_groups: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          id: string
          name: string
          owner_id: string
        }[]
      }
      admin_list_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          group_name: string
          is_admin: boolean
          user_id: string
        }[]
      }
      admin_password_deadline: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      apply_kitchen_batch: {
        Args: { _batch_id: string; _kitchen_owner: string; _operations: Json }
        Returns: Json
      }
      apply_kitchen_operations: { Args: { _operations: Json }; Returns: Json }
      apply_kitchen_operations_scoped: {
        Args: { _kitchen_owner: string; _operations: Json }
        Returns: Json
      }
      create_kitchen_group: { Args: { _name: string }; Returns: string }
      current_admin_session_deadline: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      join_kitchen_group: { Args: { _code: string }; Returns: boolean }
      kitchen_changes: { Args: { _since?: string }; Returns: Json }
      kitchen_entity_id: {
        Args: { _key: string; _owner: string; _table: string }
        Returns: string
      }
      mise_product_key: { Args: { _name: string }; Returns: string }
      my_group_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_kitchen_owner: { Args: Record<PropertyKey, never>; Returns: string }
      my_section: { Args: Record<PropertyKey, never>; Returns: string }
      record_login_failure: {
        Args: {
          _key: string
          _max: number
          _steps_ms: number[]
          _window_ms: number
        }
        Returns: string
      }
      section_own_recipe_keys: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      section_product_allergens: {
        Args: { _owner: string; _since: string }
        Returns: Json
      }
      section_recipe_keys: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      stock_movement_row: {
        Args: {
          m: Omit<
            Database["public"]["Tables"]["stock_movements"]["Row"],
            Database["public"]["Tables"]["stock_movements"]["ComputedFields"]
          >
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
