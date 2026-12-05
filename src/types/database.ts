export type SelectionMode = 'overall' | 'folder' | 'both' | 'unlimited';
export type GalleryStatus = 'active' | 'draft' | 'expired';
export type SubmissionStatus = 'not_started' | 'in_progress' | 'submitted';

export interface Database {
  public: {
    Tables: {
      photographers: {
        Row: {
          id: string;
          studio_name: string;
          photographer_name: string;
          email: string;
          plan_name: string;
          storage_quota_bytes: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          studio_name: string;
          photographer_name: string;
          email: string;
          plan_name?: string;
          storage_quota_bytes?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          studio_name?: string;
          photographer_name?: string;
          email?: string;
          plan_name?: string;
          storage_quota_bytes?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      weddings: {
        Row: {
          id: string;
          photographer_id: string;
          slug: string;
          couple_name: string;
          client_email: string | null;
          client_phone: string | null;
          wedding_date: string;
          location: string | null;
          description: string | null;
          cover_image: string;
          status: GalleryStatus;
          is_public_showcase: boolean;
          password_protected: boolean;
          gallery_password_hash: string | null;
          expiry_date: string | null;
          selection_mode: SelectionMode;
          overall_limit: number;
          allow_editing_after_submit: boolean;
          submission_status: SubmissionStatus;
          submitted_at: string | null;
          last_updated_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          photographer_id: string;
          slug: string;
          couple_name: string;
          client_email?: string | null;
          client_phone?: string | null;
          wedding_date: string;
          location?: string | null;
          description?: string | null;
          cover_image: string;
          status?: GalleryStatus;
          is_public_showcase?: boolean;
          password_protected?: boolean;
          gallery_password_hash?: string | null;
          expiry_date?: string | null;
          selection_mode?: SelectionMode;
          overall_limit?: number;
          allow_editing_after_submit?: boolean;
          submission_status?: SubmissionStatus;
          submitted_at?: string | null;
          last_updated_at?: string;
          created_at?: string;
        };
        Update: {
          slug?: string;
          couple_name?: string;
          client_email?: string | null;
          client_phone?: string | null;
          wedding_date?: string;
          location?: string | null;
          description?: string | null;
          cover_image?: string;
          status?: GalleryStatus;
          is_public_showcase?: boolean;
          password_protected?: boolean;
          gallery_password_hash?: string | null;
          expiry_date?: string | null;
          selection_mode?: SelectionMode;
          overall_limit?: number;
          allow_editing_after_submit?: boolean;
          submission_status?: SubmissionStatus;
          submitted_at?: string | null;
          last_updated_at?: string;
        };
        Relationships: [];
      };
      folders: {
        Row: {
          id: string;
          wedding_id: string;
          name: string;
          sort_order: number;
          cover_image: string;
          selection_limit: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          wedding_id: string;
          name: string;
          sort_order?: number;
          cover_image: string;
          selection_limit?: number | null;
          created_at?: string;
        };
        Update: {
          name?: string;
          sort_order?: number;
          cover_image?: string;
          selection_limit?: number | null;
        };
        Relationships: [];
      };
      photos: {
        Row: {
          id: string;
          wedding_id: string;
          folder_id: string;
          filename: string;
          url: string;
          thumb_url: string | null;
          display_url: string | null;
          r2_object_key: string | null;
          r2_thumb_key: string | null;
          r2_display_key: string | null;
          size_bytes: number;
          width: number;
          height: number;
          uploaded_at: string;
        };
        Insert: {
          id?: string;
          wedding_id: string;
          folder_id: string;
          filename: string;
          url: string;
          thumb_url?: string | null;
          display_url?: string | null;
          r2_object_key?: string | null;
          r2_thumb_key?: string | null;
          r2_display_key?: string | null;
          size_bytes: number;
          width: number;
          height: number;
          uploaded_at?: string;
        };
        Update: {
          filename?: string;
          url?: string;
          thumb_url?: string | null;
          display_url?: string | null;
          r2_object_key?: string | null;
          r2_thumb_key?: string | null;
          r2_display_key?: string | null;
          size_bytes?: number;
          width?: number;
          height?: number;
        };
        Relationships: [];
      };
      photo_selections: {
        Row: {
          id: string;
          wedding_id: string;
          folder_id: string;
          photo_id: string;
          selected_at: string;
        };
        Insert: {
          id?: string;
          wedding_id: string;
          folder_id: string;
          photo_id: string;
          selected_at?: string;
        };
        Update: {
          selected_at?: string;
        };
        Relationships: [];
      };
      gallery_access_sessions: {
        Row: {
          id: string;
          wedding_id: string;
          token_hash: string;
          expires_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          wedding_id: string;
          token_hash: string;
          expires_at: string;
          created_at?: string;
        };
        Update: {
          expires_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      set_wedding_gallery_password: {
        Args: {
          p_wedding_id: string;
          p_password_protected: boolean;
          p_plain_password: string | null;
        };
        Returns: void;
      };
      verify_gallery_access: {
        Args: {
          p_slug: string;
          p_password: string | null;
        };
        Returns: unknown;
      };
      get_customer_gallery: {
        Args: {
          p_slug: string;
          p_access_token: string | null;
        };
        Returns: unknown;
      };
      get_customer_folder_photos: {
        Args: {
          p_wedding_id: string;
          p_folder_id: string;
          p_access_token: string | null;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: unknown;
      };
      get_customer_selected_photos: {
        Args: {
          p_wedding_id: string;
          p_access_token: string | null;
        };
        Returns: unknown;
      };
      client_set_photo_selection: {
        Args: {
          p_wedding_id: string;
          p_photo_id: string;
          p_selected: boolean;
          p_select_only: boolean;
          p_access_token: string | null;
        };
        Returns: unknown;
      };
      client_submit_selections: {
        Args: {
          p_wedding_id: string;
          p_access_token: string | null;
        };
        Returns: unknown;
      };
      get_public_showcase_galleries: {
        Args: Record<string, never>;
        Returns: unknown;
      };
      get_photographer_wedding_summaries: {
        Args: Record<string, never>;
        Returns: unknown;
      };
      get_photographer_folder_summaries: {
        Args: { p_wedding_id: string };
        Returns: unknown;
      };
      reorder_wedding_folders: {
        Args: {
          p_wedding_id: string;
          p_folder_ids: string[];
        };
        Returns: void;
      };
    };
    Enums: {
      selection_mode: SelectionMode;
      gallery_status: GalleryStatus;
      submission_status: SubmissionStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
