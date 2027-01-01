
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "academic_years": {
                  Row: {
                    "centre_id": string,"created_at": string,"ends_on": string,"id": string,"is_current": boolean,"label": string,"starts_on": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"created_at"?: string,"ends_on": string,"id"?: string,"is_current"?: boolean,"label": string,"starts_on": string,"updated_at"?: string
                  }
                  Update: {
                    "centre_id"?: string,"created_at"?: string,"ends_on"?: string,"id"?: string,"is_current"?: boolean,"label"?: string,"starts_on"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "academic_years_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"admin_permissions": {
                  Row: {
                    "centre_id": string,"created_at": string,"permission": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"created_at"?: string,"permission": string,"user_id": string
                  }
                  Update: {
                    "centre_id"?: string,"created_at"?: string,"permission"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_permissions_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_permissions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"admission_counters": {
                  Row: {
                    "branch_id": string,"centre_id": string,"last_serial": number,"year_2": number
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"last_serial": number,"year_2": number
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"last_serial"?: number,"year_2"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "admission_counters_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admission_counters_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"announcements": {
                  Row: {
                    "academic_year_id": string,"audience_role": string,"batch_id": string | null,"body": string,"branch_id": string | null,"centre_id": string,"class_id": string | null,"created_at": string,"created_by": string,"decided_at": string | null,"decided_by": string | null,"deleted_at": string | null,"file_id": string | null,"id": string,"publish_at": string | null,"published_at": string | null,"reject_reason": string | null,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"audience_role"?: string,"batch_id"?: string | null,"body": string,"branch_id"?: string | null,"centre_id"?: string,"class_id"?: string | null,"created_at"?: string,"created_by": string,"decided_at"?: string | null,"decided_by"?: string | null,"deleted_at"?: string | null,"file_id"?: string | null,"id"?: string,"publish_at"?: string | null,"published_at"?: string | null,"reject_reason"?: string | null,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"audience_role"?: string,"batch_id"?: string | null,"body"?: string,"branch_id"?: string | null,"centre_id"?: string,"class_id"?: string | null,"created_at"?: string,"created_by"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"deleted_at"?: string | null,"file_id"?: string | null,"id"?: string,"publish_at"?: string | null,"published_at"?: string | null,"reject_reason"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcements_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_file_id_fkey"
      columns: ["file_id"]
isOneToOne: true
      referencedRelation: "files"
      referencedColumns: ["id"]
    }
                  ]
                },"app_settings": {
                  Row: {
                    "centre_id": string,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "centre_id"?: string,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "app_settings_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "app_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"assignments": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"closes_at": string | null,"created_at": string,"created_by": string,"deleted_at": string | null,"due_at": string,"file_id": string | null,"id": string,"instructions": string | null,"max_marks": number,"subject_id": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"closes_at"?: string | null,"created_at"?: string,"created_by": string,"deleted_at"?: string | null,"due_at": string,"file_id"?: string | null,"id"?: string,"instructions"?: string | null,"max_marks": number,"subject_id": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"closes_at"?: string | null,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"due_at"?: string,"file_id"?: string | null,"id"?: string,"instructions"?: string | null,"max_marks"?: number,"subject_id"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assignments_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_file_id_fkey"
      columns: ["file_id"]
isOneToOne: true
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"first_marked_at": string | null,"lecture_id": string,"marked_at": string,"marked_by": string | null,"status": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"first_marked_at"?: string | null,"lecture_id": string,"marked_at"?: string,"marked_by"?: string | null,"status": string,"student_id": string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"first_marked_at"?: string | null,"lecture_id"?: string,"marked_at"?: string,"marked_by"?: string | null,"status"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_lecture_id_fkey"
      columns: ["lecture_id"]
isOneToOne: false
      referencedRelation: "lectures"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_marked_by_fkey"
      columns: ["marked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"after": Json | null,"before": Json | null,"branch_id": string | null,"centre_id": string,"id": number,"occurred_at": string,"row_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"branch_id"?: string | null,"centre_id"?: string,"id"?: never,"occurred_at"?: string,"row_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"branch_id"?: string | null,"centre_id"?: string,"id"?: never,"occurred_at"?: string,"row_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"batch_fees": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"created_at": string,"installment_1_due_on": string,"installment_1_paise": number,"installment_2_due_on": string,"installment_2_paise": number,"total_paise": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"installment_1_due_on": string,"installment_1_paise": number,"installment_2_due_on": string,"installment_2_paise": number,"total_paise"?: never,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"installment_1_due_on"?: string,"installment_1_paise"?: number,"installment_2_due_on"?: string,"installment_2_paise"?: number,"total_paise"?: never,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "batch_fees_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batch_fees_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: true
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batch_fees_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batch_fees_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"batch_holidays": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"created_at": string,"ends_on": string,"id": string,"reason": string,"starts_on": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"ends_on": string,"id"?: string,"reason": string,"starts_on": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"ends_on"?: string,"id"?: string,"reason"?: string,"starts_on"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "batch_holidays_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batch_holidays_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batch_holidays_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batch_holidays_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"batch_subjects": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"created_at": string,"subject_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"subject_id": string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"subject_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "batch_subjects_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batch_subjects_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batch_subjects_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batch_subjects_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batch_subjects_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"batches": {
                  Row: {
                    "academic_year_id": string,"board_id": string,"branch_id": string,"centre_id": string,"class_id": string,"created_at": string,"id": string,"is_active": boolean,"medium_id": string,"name": string,"shift": string,"starts_on": string | null,"updated_at": string,"usual_days": (number)[] | null,"usual_ends_at": string | null,"usual_room_id": string | null,"usual_starts_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"board_id": string,"branch_id": string,"centre_id"?: string,"class_id": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"medium_id": string,"name": string,"shift": string,"starts_on"?: string | null,"updated_at"?: string,"usual_days"?: (number)[] | null,"usual_ends_at"?: string | null,"usual_room_id"?: string | null,"usual_starts_at"?: string | null
                  }
                  Update: {
                    "academic_year_id"?: string,"board_id"?: string,"branch_id"?: string,"centre_id"?: string,"class_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"medium_id"?: string,"name"?: string,"shift"?: string,"starts_on"?: string | null,"updated_at"?: string,"usual_days"?: (number)[] | null,"usual_ends_at"?: string | null,"usual_room_id"?: string | null,"usual_starts_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "batches_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batches_board_id_fkey"
      columns: ["board_id"]
isOneToOne: false
      referencedRelation: "boards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batches_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batches_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batches_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batches_medium_id_fkey"
      columns: ["medium_id"]
isOneToOne: false
      referencedRelation: "mediums"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "batches_usual_room_id_fkey"
      columns: ["usual_room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    }
                  ]
                },"boards": {
                  Row: {
                    "centre_id": string,"created_at": string,"id": string,"is_active": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "centre_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "boards_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"branch_transfers": {
                  Row: {
                    "academic_year_id": string,"carried_paise": number,"centre_id": string,"created_at": string,"created_by": string | null,"from_batch_id": string,"from_branch_id": string,"from_plan_id": string | null,"id": string,"reason": string | null,"student_id": string,"to_batch_id": string,"to_branch_id": string,"to_plan_id": string | null,"transferred_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"carried_paise"?: number,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"from_batch_id": string,"from_branch_id": string,"from_plan_id"?: string | null,"id"?: string,"reason"?: string | null,"student_id": string,"to_batch_id": string,"to_branch_id": string,"to_plan_id"?: string | null,"transferred_on": string
                  }
                  Update: {
                    "academic_year_id"?: string,"carried_paise"?: number,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"from_batch_id"?: string,"from_branch_id"?: string,"from_plan_id"?: string | null,"id"?: string,"reason"?: string | null,"student_id"?: string,"to_batch_id"?: string,"to_branch_id"?: string,"to_plan_id"?: string | null,"transferred_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "branch_transfers_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "branch_transfers_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "branch_transfers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "branch_transfers_from_batch_id_fkey"
      columns: ["from_batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "branch_transfers_from_branch_id_fkey"
      columns: ["from_branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "branch_transfers_from_plan_id_fkey"
      columns: ["from_plan_id"]
isOneToOne: false
      referencedRelation: "fee_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "branch_transfers_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "branch_transfers_to_batch_id_fkey"
      columns: ["to_batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "branch_transfers_to_branch_id_fkey"
      columns: ["to_branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "branch_transfers_to_plan_id_fkey"
      columns: ["to_plan_id"]
isOneToOne: false
      referencedRelation: "fee_plans"
      referencedColumns: ["id"]
    }
                  ]
                },"branches": {
                  Row: {
                    "address": string | null,"centre_id": string,"code": string,"created_at": string,"id": string,"is_active": boolean,"name": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"centre_id"?: string,"code": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"centre_id"?: string,"code"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "branches_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"branding": {
                  Row: {
                    "branch_id": string,"centre_id": string,"created_at": string,"logo_file_id": string | null,"logo_key": string | null,"receipt_footer": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"created_at"?: string,"logo_file_id"?: string | null,"logo_key"?: string | null,"receipt_footer"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"created_at"?: string,"logo_file_id"?: string | null,"logo_key"?: string | null,"receipt_footer"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "branding_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: true
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "branding_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "branding_logo_file_id_fkey"
      columns: ["logo_file_id"]
isOneToOne: false
      referencedRelation: "files"
      referencedColumns: ["id"]
    }
                  ]
                },"centre_closures": {
                  Row: {
                    "centre_id": string,"closed_at": string,"closed_by": string,"deactivated_ids": (string)[],"reason": string | null,"reopened_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"closed_at"?: string,"closed_by": string,"deactivated_ids"?: (string)[],"reason"?: string | null,"reopened_at"?: string | null
                  }
                  Update: {
                    "centre_id"?: string,"closed_at"?: string,"closed_by"?: string,"deactivated_ids"?: (string)[],"reason"?: string | null,"reopened_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "centre_closures_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: true
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "centre_closures_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"centre_events": {
                  Row: {
                    "actor_id": string | null,"centre_id": string,"created_at": string,"detail": NonNullable<Json>,"id": string,"kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"centre_id"?: string,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: string,"kind": string
                  }
                  Update: {
                    "actor_id"?: string | null,"centre_id"?: string,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: string,"kind"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "centre_events_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"centre_notes": {
                  Row: {
                    "body": string,"centre_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"centre_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "body"?: string,"centre_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "centre_notes_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: true
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"centre_policies": {
                  Row: {
                    "attendance_marking": string,"attendance_window_hours": number,"centre_id": string,"doubts_without_names": string,"parents_message_parents": string,"parents_message_teachers": string,"student_chat_groups": string,"student_fee_alerts": string,"student_self_absence": string,"students_message_students": string,"teacher_announcements": string,"teacher_chat_groups": string,"teacher_content_library": string,"teacher_lecture_changes": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attendance_marking"?: string,"attendance_window_hours"?: number,"centre_id"?: string,"doubts_without_names"?: string,"parents_message_parents"?: string,"parents_message_teachers"?: string,"student_chat_groups"?: string,"student_fee_alerts"?: string,"student_self_absence"?: string,"students_message_students"?: string,"teacher_announcements"?: string,"teacher_chat_groups"?: string,"teacher_content_library"?: string,"teacher_lecture_changes"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "attendance_marking"?: string,"attendance_window_hours"?: number,"centre_id"?: string,"doubts_without_names"?: string,"parents_message_parents"?: string,"parents_message_teachers"?: string,"student_chat_groups"?: string,"student_fee_alerts"?: string,"student_self_absence"?: string,"students_message_students"?: string,"teacher_announcements"?: string,"teacher_chat_groups"?: string,"teacher_content_library"?: string,"teacher_lecture_changes"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "centre_policies_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: true
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "centre_policies_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"centres": {
                  Row: {
                    "billing_address": string | null,"billing_cycle": string | null,"billing_name": string | null,"billing_state": string | null,"branch_limit": number | null,"brand_accent": string | null,"brand_primary": string | null,"cancel_at": string | null,"city": string | null,"closed_at": string | null,"code": string,"created_at": string,"current_period_end": string | null,"delete_after": string | null,"gstin": string | null,"id": string,"kind": string,"name": string,"onboarding_status": string,"onboarding_steps": (string)[],"owner_email": string | null,"owner_name": string | null,"owner_phone": string | null,"past_due_since": string | null,"paused_at": string | null,"paused_reason": string | null,"payment_method": string | null,"pending_cycle": string | null,"pending_plan": string | null,"plan": string,"purged_at": string | null,"razorpay_customer_id": string | null,"razorpay_subscription_id": string | null,"retry_requested_at": string | null,"staff_limit": number | null,"status": string,"storage_gb": number | null,"student_limit": number | null,"trial_ends_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_address"?: string | null,"billing_cycle"?: string | null,"billing_name"?: string | null,"billing_state"?: string | null,"branch_limit"?: number | null,"brand_accent"?: string | null,"brand_primary"?: string | null,"cancel_at"?: string | null,"city"?: string | null,"closed_at"?: string | null,"code": string,"created_at"?: string,"current_period_end"?: string | null,"delete_after"?: string | null,"gstin"?: string | null,"id"?: string,"kind"?: string,"name": string,"onboarding_status"?: string,"onboarding_steps"?: (string)[],"owner_email"?: string | null,"owner_name"?: string | null,"owner_phone"?: string | null,"past_due_since"?: string | null,"paused_at"?: string | null,"paused_reason"?: string | null,"payment_method"?: string | null,"pending_cycle"?: string | null,"pending_plan"?: string | null,"plan"?: string,"purged_at"?: string | null,"razorpay_customer_id"?: string | null,"razorpay_subscription_id"?: string | null,"retry_requested_at"?: string | null,"staff_limit"?: number | null,"status"?: string,"storage_gb"?: number | null,"student_limit"?: number | null,"trial_ends_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "billing_address"?: string | null,"billing_cycle"?: string | null,"billing_name"?: string | null,"billing_state"?: string | null,"branch_limit"?: number | null,"brand_accent"?: string | null,"brand_primary"?: string | null,"cancel_at"?: string | null,"city"?: string | null,"closed_at"?: string | null,"code"?: string,"created_at"?: string,"current_period_end"?: string | null,"delete_after"?: string | null,"gstin"?: string | null,"id"?: string,"kind"?: string,"name"?: string,"onboarding_status"?: string,"onboarding_steps"?: (string)[],"owner_email"?: string | null,"owner_name"?: string | null,"owner_phone"?: string | null,"past_due_since"?: string | null,"paused_at"?: string | null,"paused_reason"?: string | null,"payment_method"?: string | null,"pending_cycle"?: string | null,"pending_plan"?: string | null,"plan"?: string,"purged_at"?: string | null,"razorpay_customer_id"?: string | null,"razorpay_subscription_id"?: string | null,"retry_requested_at"?: string | null,"staff_limit"?: number | null,"status"?: string,"storage_gb"?: number | null,"student_limit"?: number | null,"trial_ends_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "centres_pending_plan_fkey"
      columns: ["pending_plan"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "centres_plan_fkey"
      columns: ["plan"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["code"]
    }
                  ]
                },"chapters": {
                  Row: {
                    "branch_id": string,"centre_id": string,"class_id": string,"created_at": string,"id": string,"is_active": boolean,"name": string,"sort": number,"subject_id": string,"topics": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"class_id": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"sort"?: number,"subject_id": string,"topics"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"class_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"sort"?: number,"subject_id"?: string,"topics"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chapters_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chapters_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chapters_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chapters_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_conversations": {
                  Row: {
                    "branch_id": string | null,"centre_id": string,"created_at": string,"created_by": string,"decided_at": string | null,"decided_by": string | null,"direct_key": string | null,"id": string,"kind": string,"last_message_at": string | null,"name": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id"?: string | null,"centre_id"?: string,"created_at"?: string,"created_by": string,"decided_at"?: string | null,"decided_by"?: string | null,"direct_key"?: string | null,"id"?: string,"kind": string,"last_message_at"?: string | null,"name"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string | null,"centre_id"?: string,"created_at"?: string,"created_by"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"direct_key"?: string | null,"id"?: string,"kind"?: string,"last_message_at"?: string | null,"name"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_conversations_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_conversations_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_conversations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_conversations_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_members": {
                  Row: {
                    "centre_id": string,"cleared_at": string | null,"conversation_id": string,"has_blocked": boolean,"hidden_at": string | null,"is_admin": boolean,"is_favourite": boolean,"is_muted": boolean,"is_pinned": boolean,"joined_at": string,"last_read_at": string,"left_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"cleared_at"?: string | null,"conversation_id": string,"has_blocked"?: boolean,"hidden_at"?: string | null,"is_admin"?: boolean,"is_favourite"?: boolean,"is_muted"?: boolean,"is_pinned"?: boolean,"joined_at"?: string,"last_read_at"?: string,"left_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "centre_id"?: string,"cleared_at"?: string | null,"conversation_id"?: string,"has_blocked"?: boolean,"hidden_at"?: string | null,"is_admin"?: boolean,"is_favourite"?: boolean,"is_muted"?: boolean,"is_pinned"?: boolean,"joined_at"?: string,"last_read_at"?: string,"left_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_members_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_members_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "chat_conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_messages": {
                  Row: {
                    "body": string | null,"centre_id": string,"client_id": string | null,"conversation_id": string,"created_at": string,"event": string | null,"file_id": string | null,"id": string,"kind": string,"link_url": string | null,"sender_id": string | null,"target_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"centre_id"?: string,"client_id"?: string | null,"conversation_id": string,"created_at"?: string,"event"?: string | null,"file_id"?: string | null,"id"?: string,"kind": string,"link_url"?: string | null,"sender_id"?: string | null,"target_id"?: string | null
                  }
                  Update: {
                    "body"?: string | null,"centre_id"?: string,"client_id"?: string | null,"conversation_id"?: string,"created_at"?: string,"event"?: string | null,"file_id"?: string | null,"id"?: string,"kind"?: string,"link_url"?: string | null,"sender_id"?: string | null,"target_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_messages_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "chat_conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_messages_file_id_fkey"
      columns: ["file_id"]
isOneToOne: true
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_messages_target_id_fkey"
      columns: ["target_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_push_outbox": {
                  Row: {
                    "attempts": number,"centre_id": string,"created_at": string,"id": string,"last_error": string | null,"locked_at": string | null,"message_id": string,"next_attempt_at": string,"sent_at": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"centre_id"?: string,"created_at"?: string,"id"?: string,"last_error"?: string | null,"locked_at"?: string | null,"message_id": string,"next_attempt_at"?: string,"sent_at"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "attempts"?: number,"centre_id"?: string,"created_at"?: string,"id"?: string,"last_error"?: string | null,"locked_at"?: string | null,"message_id"?: string,"next_attempt_at"?: string,"sent_at"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_push_outbox_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_push_outbox_message_id_fkey"
      columns: ["message_id"]
isOneToOne: false
      referencedRelation: "chat_messages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_push_outbox_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_reports": {
                  Row: {
                    "branch_ids": (string)[],"centre_id": string,"closed_at": string | null,"closed_by": string | null,"conversation_id": string,"created_at": string,"id": string,"messages": NonNullable<Json>,"reported_by": string,"reported_user": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_ids"?: (string)[],"centre_id"?: string,"closed_at"?: string | null,"closed_by"?: string | null,"conversation_id": string,"created_at"?: string,"id"?: string,"messages": NonNullable<Json>,"reported_by": string,"reported_user"?: string | null,"status"?: string
                  }
                  Update: {
                    "branch_ids"?: (string)[],"centre_id"?: string,"closed_at"?: string | null,"closed_by"?: string | null,"conversation_id"?: string,"created_at"?: string,"id"?: string,"messages"?: NonNullable<Json>,"reported_by"?: string,"reported_user"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_reports_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_reports_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_reports_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "chat_conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_reports_reported_by_fkey"
      columns: ["reported_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_reports_reported_user_fkey"
      columns: ["reported_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"class_notes": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"body": string | null,"branch_id": string,"centre_id": string,"created_at": string,"created_by": string,"deleted_at": string | null,"file_id": string | null,"id": string,"lecture_id": string,"subject_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"body"?: string | null,"branch_id": string,"centre_id"?: string,"created_at"?: string,"created_by": string,"deleted_at"?: string | null,"file_id"?: string | null,"id"?: string,"lecture_id": string,"subject_id": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"body"?: string | null,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"file_id"?: string | null,"id"?: string,"lecture_id"?: string,"subject_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "class_notes_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_notes_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_notes_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_notes_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_notes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_notes_file_id_fkey"
      columns: ["file_id"]
isOneToOne: true
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_notes_lecture_id_fkey"
      columns: ["lecture_id"]
isOneToOne: false
      referencedRelation: "lectures"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_notes_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"class_year_starts": {
                  Row: {
                    "academic_year_id": string,"branch_id": string,"centre_id": string,"class_id": string,"starts_on": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"branch_id": string,"centre_id"?: string,"class_id": string,"starts_on": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"branch_id"?: string,"centre_id"?: string,"class_id"?: string,"starts_on"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "class_year_starts_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_year_starts_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_year_starts_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_year_starts_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    }
                  ]
                },"classes": {
                  Row: {
                    "branch_id": string,"centre_id": string,"created_at": string,"id": string,"is_active": boolean,"name": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "classes_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "classes_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"consents": {
                  Row: {
                    "centre_id": string,"device": string | null,"given_at": string,"given_by_name": string,"id": string,"method": string,"paper_form_no": string | null,"policy_version_id": string,"recorded_by": string | null,"relation": string,"student_id": string,"withdrawn_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"device"?: string | null,"given_at"?: string,"given_by_name": string,"id"?: string,"method": string,"paper_form_no"?: string | null,"policy_version_id": string,"recorded_by"?: string | null,"relation": string,"student_id": string,"withdrawn_at"?: string | null
                  }
                  Update: {
                    "centre_id"?: string,"device"?: string | null,"given_at"?: string,"given_by_name"?: string,"id"?: string,"method"?: string,"paper_form_no"?: string | null,"policy_version_id"?: string,"recorded_by"?: string | null,"relation"?: string,"student_id"?: string,"withdrawn_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "consents_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consents_policy_version_id_fkey"
      columns: ["policy_version_id"]
isOneToOne: false
      referencedRelation: "policy_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consents_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consents_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"coupon_redemptions": {
                  Row: {
                    "centre_id": string,"coupon_id": string,"created_at": string,"id": string,"plan_code": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"coupon_id": string,"created_at"?: string,"id"?: string,"plan_code"?: string | null
                  }
                  Update: {
                    "centre_id"?: string,"coupon_id"?: string,"created_at"?: string,"id"?: string,"plan_code"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "coupon_redemptions_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coupon_redemptions_coupon_id_fkey"
      columns: ["coupon_id"]
isOneToOne: false
      referencedRelation: "coupons"
      referencedColumns: ["id"]
    }
                  ]
                },"coupons": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"id": string,"is_live": boolean,"kind": string,"max_uses": number | null,"plans": (string)[],"razorpay_offer_id": string | null,"updated_at": string,"valid_until": string | null,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"is_live"?: boolean,"kind": string,"max_uses"?: number | null,"plans"?: (string)[],"razorpay_offer_id"?: string | null,"updated_at"?: string,"valid_until"?: string | null,"value": number
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"is_live"?: boolean,"kind"?: string,"max_uses"?: number | null,"plans"?: (string)[],"razorpay_offer_id"?: string | null,"updated_at"?: string,"valid_until"?: string | null,"value"?: number
                  }
                  Relationships: [
                    
                  ]
                },"data_requests": {
                  Row: {
                    "branch_id": string,"centre_id": string,"created_at": string,"handled_at": string | null,"handled_by": string | null,"id": string,"kind": string,"note": string | null,"received_on": string,"requested_by": string,"status": string,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"created_at"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"kind": string,"note"?: string | null,"received_on"?: string,"requested_by": string,"status"?: string,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"created_at"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"kind"?: string,"note"?: string | null,"received_on"?: string,"requested_by"?: string,"status"?: string,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_requests_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "data_requests_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "data_requests_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "data_requests_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"doubt_replies": {
                  Row: {
                    "academic_year_id": string,"author_id": string,"batch_id": string,"body": string,"branch_id": string,"centre_id": string,"created_at": string,"doubt_id": string,"file_id": string | null,"hidden_at": string | null,"hidden_by": string | null,"hidden_reason": string | null,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"author_id": string,"batch_id": string,"body": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"doubt_id": string,"file_id"?: string | null,"hidden_at"?: string | null,"hidden_by"?: string | null,"hidden_reason"?: string | null,"id"?: string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"author_id"?: string,"batch_id"?: string,"body"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"doubt_id"?: string,"file_id"?: string | null,"hidden_at"?: string | null,"hidden_by"?: string | null,"hidden_reason"?: string | null,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "doubt_replies_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubt_replies_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubt_replies_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubt_replies_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubt_replies_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubt_replies_doubt_id_fkey"
      columns: ["doubt_id"]
isOneToOne: false
      referencedRelation: "doubts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubt_replies_file_id_fkey"
      columns: ["file_id"]
isOneToOne: true
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubt_replies_hidden_by_fkey"
      columns: ["hidden_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"doubts": {
                  Row: {
                    "academic_year_id": string,"answered_at": string | null,"batch_id": string,"body": string,"branch_id": string,"centre_id": string,"created_at": string,"deleted_at": string | null,"file_id": string | null,"hidden_at": string | null,"hidden_by": string | null,"hidden_reason": string | null,"id": string,"last_reply_at": string | null,"student_id": string,"subject_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"answered_at"?: string | null,"batch_id": string,"body": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"file_id"?: string | null,"hidden_at"?: string | null,"hidden_by"?: string | null,"hidden_reason"?: string | null,"id"?: string,"last_reply_at"?: string | null,"student_id": string,"subject_id": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"answered_at"?: string | null,"batch_id"?: string,"body"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"file_id"?: string | null,"hidden_at"?: string | null,"hidden_by"?: string | null,"hidden_reason"?: string | null,"id"?: string,"last_reply_at"?: string | null,"student_id"?: string,"subject_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "doubts_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubts_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubts_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubts_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubts_file_id_fkey"
      columns: ["file_id"]
isOneToOne: true
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubts_hidden_by_fkey"
      columns: ["hidden_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubts_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doubts_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"enquiries": {
                  Row: {
                    "branch_id": string,"centre_id": string,"class_id": string | null,"converted_student_id": string | null,"created_at": string,"created_by": string,"deleted_at": string | null,"email": string | null,"follow_up_on": string | null,"id": string,"notes": string | null,"parent_name": string | null,"phone": string,"school_name": string | null,"source": string,"status": string,"student_name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"class_id"?: string | null,"converted_student_id"?: string | null,"created_at"?: string,"created_by": string,"deleted_at"?: string | null,"email"?: string | null,"follow_up_on"?: string | null,"id"?: string,"notes"?: string | null,"parent_name"?: string | null,"phone": string,"school_name"?: string | null,"source": string,"status"?: string,"student_name": string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"class_id"?: string | null,"converted_student_id"?: string | null,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"email"?: string | null,"follow_up_on"?: string | null,"id"?: string,"notes"?: string | null,"parent_name"?: string | null,"phone"?: string,"school_name"?: string | null,"source"?: string,"status"?: string,"student_name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enquiries_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enquiries_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enquiries_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enquiries_converted_student_id_fkey"
      columns: ["converted_student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enquiries_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"enrolments": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"created_at": string,"ends_on": string | null,"id": string,"starts_on": string,"status": string,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"ends_on"?: string | null,"id"?: string,"starts_on"?: string,"status"?: string,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"ends_on"?: string | null,"id"?: string,"starts_on"?: string,"status"?: string,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enrolments_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrolments_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrolments_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrolments_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrolments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"exam_marks": {
                  Row: {
                    "absent": boolean,"academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"created_at": string,"entered_by": string | null,"exam_subject_id": string,"marks": number | null,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "absent"?: boolean,"academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"entered_by"?: string | null,"exam_subject_id": string,"marks"?: number | null,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "absent"?: boolean,"academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"entered_by"?: string | null,"exam_subject_id"?: string,"marks"?: number | null,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exam_marks_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_marks_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_marks_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_marks_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_marks_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_marks_exam_subject_id_fkey"
      columns: ["exam_subject_id"]
isOneToOne: false
      referencedRelation: "exam_subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_marks_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"exam_subjects": {
                  Row: {
                    "centre_id": string,"exam_date": string | null,"exam_id": string,"id": string,"max_marks": number,"pass_marks": number,"position": number,"subject_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"exam_date"?: string | null,"exam_id": string,"id"?: string,"max_marks": number,"pass_marks": number,"position": number,"subject_id": string
                  }
                  Update: {
                    "centre_id"?: string,"exam_date"?: string | null,"exam_id"?: string,"id"?: string,"max_marks"?: number,"pass_marks"?: number,"position"?: number,"subject_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exam_subjects_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_subjects_exam_id_fkey"
      columns: ["exam_id"]
isOneToOne: false
      referencedRelation: "exams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_subjects_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"exams": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"created_at": string,"created_by": string,"deleted_at": string | null,"ends_on": string,"id": string,"name": string,"results_published_at": string | null,"results_published_by": string | null,"starts_on": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"created_by": string,"deleted_at"?: string | null,"ends_on": string,"id"?: string,"name": string,"results_published_at"?: string | null,"results_published_by"?: string | null,"starts_on": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"ends_on"?: string,"id"?: string,"name"?: string,"results_published_at"?: string | null,"results_published_by"?: string | null,"starts_on"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exams_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exams_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exams_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exams_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exams_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exams_results_published_by_fkey"
      columns: ["results_published_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"fee_adjustments": {
                  Row: {
                    "academic_year_id": string,"amount_paise": number,"branch_id": string,"carried_to_plan_id": string | null,"centre_id": string,"created_at": string,"created_by": string | null,"id": string,"installment_id": string | null,"kind": string,"plan_id": string,"reason": string,"student_id": string,"waives_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"amount_paise": number,"branch_id": string,"carried_to_plan_id"?: string | null,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"installment_id"?: string | null,"kind": string,"plan_id": string,"reason": string,"student_id": string,"waives_id"?: string | null
                  }
                  Update: {
                    "academic_year_id"?: string,"amount_paise"?: number,"branch_id"?: string,"carried_to_plan_id"?: string | null,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"installment_id"?: string | null,"kind"?: string,"plan_id"?: string,"reason"?: string,"student_id"?: string,"waives_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "fee_adjustments_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_adjustments_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_adjustments_carried_to_plan_id_fkey"
      columns: ["carried_to_plan_id"]
isOneToOne: false
      referencedRelation: "fee_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_adjustments_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_adjustments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_adjustments_installment_id_fkey"
      columns: ["installment_id"]
isOneToOne: false
      referencedRelation: "fee_installments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_adjustments_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "fee_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_adjustments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_adjustments_waives_id_fkey"
      columns: ["waives_id"]
isOneToOne: false
      referencedRelation: "fee_adjustments"
      referencedColumns: ["id"]
    }
                  ]
                },"fee_fine_settings": {
                  Row: {
                    "amount_paise": number,"branch_id": string,"centre_id": string,"created_at": string,"enabled": boolean,"grace_days": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise"?: number,"branch_id": string,"centre_id"?: string,"created_at"?: string,"enabled"?: boolean,"grace_days"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "amount_paise"?: number,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"enabled"?: boolean,"grace_days"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "fee_fine_settings_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: true
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_fine_settings_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_fine_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"fee_installments": {
                  Row: {
                    "academic_year_id": string,"amount_paise": number,"branch_id": string,"centre_id": string,"created_at": string,"due_on": string,"id": string,"is_carried_back": boolean,"plan_id": string,"seq": number,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"amount_paise": number,"branch_id": string,"centre_id"?: string,"created_at"?: string,"due_on": string,"id"?: string,"is_carried_back"?: boolean,"plan_id": string,"seq": number,"student_id": string
                  }
                  Update: {
                    "academic_year_id"?: string,"amount_paise"?: number,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"due_on"?: string,"id"?: string,"is_carried_back"?: boolean,"plan_id"?: string,"seq"?: number,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fee_installments_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_installments_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_installments_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_installments_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "fee_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_installments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"fee_plans": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"carried_from_plan_id": string | null,"centre_id": string,"created_at": string,"created_by": string | null,"id": string,"opening_due_paise": number,"plan_type": string,"returned_due_paise": number,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"carried_from_plan_id"?: string | null,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"opening_due_paise"?: number,"plan_type"?: string,"returned_due_paise"?: number,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"carried_from_plan_id"?: string | null,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"opening_due_paise"?: number,"plan_type"?: string,"returned_due_paise"?: number,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fee_plans_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_plans_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_plans_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_plans_carried_from_plan_id_fkey"
      columns: ["carried_from_plan_id"]
isOneToOne: false
      referencedRelation: "fee_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_plans_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_plans_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_plans_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"fee_reminders": {
                  Row: {
                    "academic_year_id": string,"amount_paise": number,"branch_id": string,"centre_id": string,"channel": string,"id": string,"message": string,"plan_id": string,"sent_at": string,"sent_by": string | null,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"amount_paise": number,"branch_id": string,"centre_id"?: string,"channel": string,"id"?: string,"message": string,"plan_id": string,"sent_at"?: string,"sent_by"?: string | null,"student_id": string
                  }
                  Update: {
                    "academic_year_id"?: string,"amount_paise"?: number,"branch_id"?: string,"centre_id"?: string,"channel"?: string,"id"?: string,"message"?: string,"plan_id"?: string,"sent_at"?: string,"sent_by"?: string | null,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fee_reminders_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_reminders_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_reminders_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_reminders_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "fee_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_reminders_sent_by_fkey"
      columns: ["sent_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_reminders_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"files": {
                  Row: {
                    "academic_year_id": string | null,"area": string,"branch_id": string | null,"centre_id": string,"created_at": string,"created_by": string,"deleted_at": string | null,"id": string,"mime_type": string,"object_key": string,"original_name": string,"size_bytes": number,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id"?: string | null,"area": string,"branch_id"?: string | null,"centre_id"?: string,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"id"?: string,"mime_type": string,"object_key": string,"original_name": string,"size_bytes": number,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string | null,"area"?: string,"branch_id"?: string | null,"centre_id"?: string,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"id"?: string,"mime_type"?: string,"object_key"?: string,"original_name"?: string,"size_bytes"?: number,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "files_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "files_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "files_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "files_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "billed_to": NonNullable<Json>,"centre_id": string,"cgst_paise": number,"coupon_code": string | null,"created_at": string,"cycle": string | null,"description": string,"discount_paise": number,"id": string,"igst_paise": number,"issued_on": string,"number": string,"paid_via": string | null,"pdf_key": string | null,"period_end": string | null,"period_start": string | null,"plan_code": string | null,"razorpay_invoice_id": string | null,"razorpay_payment_id": string | null,"sgst_paise": number,"status": string,"supplier": NonNullable<Json>,"taxable_paise": number,"total_paise": number
                  }
                  ComputedFields: never
                  Insert: {
                    "billed_to"?: NonNullable<Json>,"centre_id"?: string,"cgst_paise"?: number,"coupon_code"?: string | null,"created_at"?: string,"cycle"?: string | null,"description": string,"discount_paise"?: number,"id"?: string,"igst_paise"?: number,"issued_on"?: string,"number": string,"paid_via"?: string | null,"pdf_key"?: string | null,"period_end"?: string | null,"period_start"?: string | null,"plan_code"?: string | null,"razorpay_invoice_id"?: string | null,"razorpay_payment_id"?: string | null,"sgst_paise"?: number,"status"?: string,"supplier"?: NonNullable<Json>,"taxable_paise": number,"total_paise": number
                  }
                  Update: {
                    "billed_to"?: NonNullable<Json>,"centre_id"?: string,"cgst_paise"?: number,"coupon_code"?: string | null,"created_at"?: string,"cycle"?: string | null,"description"?: string,"discount_paise"?: number,"id"?: string,"igst_paise"?: number,"issued_on"?: string,"number"?: string,"paid_via"?: string | null,"pdf_key"?: string | null,"period_end"?: string | null,"period_start"?: string | null,"plan_code"?: string | null,"razorpay_invoice_id"?: string | null,"razorpay_payment_id"?: string | null,"sgst_paise"?: number,"status"?: string,"supplier"?: NonNullable<Json>,"taxable_paise"?: number,"total_paise"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_plan_code_fkey"
      columns: ["plan_code"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["code"]
    }
                  ]
                },"leave_requests": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"call_note": string | null,"centre_id": string,"created_at": string,"decided_at": string | null,"decided_by": string | null,"from_date": string,"id": string,"reason": string,"requested_by": string | null,"status": string,"student_id": string,"to_date": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"call_note"?: string | null,"centre_id"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"from_date": string,"id"?: string,"reason": string,"requested_by"?: string | null,"status"?: string,"student_id": string,"to_date": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"call_note"?: string | null,"centre_id"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"from_date"?: string,"id"?: string,"reason"?: string,"requested_by"?: string | null,"status"?: string,"student_id"?: string,"to_date"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leave_requests_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_requests_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_requests_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_requests_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_requests_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_requests_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_requests_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"lecture_change_requests": {
                  Row: {
                    "branch_id": string,"centre_id": string,"created_at": string,"decided_at": string | null,"decided_by": string | null,"decision_note": string | null,"id": string,"kind": string,"lecture_id": string,"new_ends_at": string | null,"new_room_id": string | null,"new_starts_at": string | null,"reason": string,"status": string,"teacher_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_note"?: string | null,"id"?: string,"kind": string,"lecture_id": string,"new_ends_at"?: string | null,"new_room_id"?: string | null,"new_starts_at"?: string | null,"reason": string,"status"?: string,"teacher_id": string
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_note"?: string | null,"id"?: string,"kind"?: string,"lecture_id"?: string,"new_ends_at"?: string | null,"new_room_id"?: string | null,"new_starts_at"?: string | null,"reason"?: string,"status"?: string,"teacher_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lecture_change_requests_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_change_requests_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_change_requests_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_change_requests_lecture_id_fkey"
      columns: ["lecture_id"]
isOneToOne: false
      referencedRelation: "lectures"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_change_requests_new_room_id_fkey"
      columns: ["new_room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_change_requests_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lecture_changes": {
                  Row: {
                    "after": NonNullable<Json>,"before": NonNullable<Json>,"branch_id": string,"centre_id": string,"changed_by": string | null,"created_at": string,"id": string,"kinds": (string)[],"lecture_id": string,"reason": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "after": NonNullable<Json>,"before": NonNullable<Json>,"branch_id": string,"centre_id"?: string,"changed_by"?: string | null,"created_at"?: string,"id"?: string,"kinds": (string)[],"lecture_id": string,"reason"?: string | null
                  }
                  Update: {
                    "after"?: NonNullable<Json>,"before"?: NonNullable<Json>,"branch_id"?: string,"centre_id"?: string,"changed_by"?: string | null,"created_at"?: string,"id"?: string,"kinds"?: (string)[],"lecture_id"?: string,"reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lecture_changes_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_changes_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_changes_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_changes_lecture_id_fkey"
      columns: ["lecture_id"]
isOneToOne: false
      referencedRelation: "lectures"
      referencedColumns: ["id"]
    }
                  ]
                },"lecture_series": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"created_at": string,"created_by": string | null,"ends_at": string,"ends_on": string,"id": string,"meet_link": string | null,"room_id": string | null,"starts_at": string,"starts_on": string,"subject_id": string,"teacher_id": string,"updated_at": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"ends_at": string,"ends_on": string,"id"?: string,"meet_link"?: string | null,"room_id"?: string | null,"starts_at": string,"starts_on": string,"subject_id": string,"teacher_id": string,"updated_at"?: string,"weekday": number
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"ends_at"?: string,"ends_on"?: string,"id"?: string,"meet_link"?: string | null,"room_id"?: string | null,"starts_at"?: string,"starts_on"?: string,"subject_id"?: string,"teacher_id"?: string,"updated_at"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "lecture_series_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_series_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_series_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_series_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_series_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_series_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_series_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lecture_series_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"lectures": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"cancel_reason": string | null,"centre_id": string,"created_at": string,"ends_at": string,"id": string,"is_custom": boolean,"meet_link": string | null,"room_id": string | null,"series_date": string | null,"series_id": string | null,"starts_at": string,"status": string,"subject_id": string,"teacher_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"cancel_reason"?: string | null,"centre_id"?: string,"created_at"?: string,"ends_at": string,"id"?: string,"is_custom"?: boolean,"meet_link"?: string | null,"room_id"?: string | null,"series_date"?: string | null,"series_id"?: string | null,"starts_at": string,"status"?: string,"subject_id": string,"teacher_id": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"cancel_reason"?: string | null,"centre_id"?: string,"created_at"?: string,"ends_at"?: string,"id"?: string,"is_custom"?: boolean,"meet_link"?: string | null,"room_id"?: string | null,"series_date"?: string | null,"series_id"?: string | null,"starts_at"?: string,"status"?: string,"subject_id"?: string,"teacher_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lectures_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lectures_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lectures_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lectures_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lectures_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lectures_series_id_fkey"
      columns: ["series_id"]
isOneToOne: false
      referencedRelation: "lecture_series"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lectures_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lectures_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"mediums": {
                  Row: {
                    "centre_id": string,"created_at": string,"id": string,"is_active": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "centre_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mediums_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"monthly_stats": {
                  Row: {
                    "academic_year_id": string | null,"attendance_pct": number | null,"branch_id": string,"centre_id": string,"collected_paise": number,"month": string,"pending_paise": number | null,"students": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id"?: string | null,"attendance_pct"?: number | null,"branch_id": string,"centre_id"?: string,"collected_paise"?: number,"month": string,"pending_paise"?: number | null,"students"?: number,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string | null,"attendance_pct"?: number | null,"branch_id"?: string,"centre_id"?: string,"collected_paise"?: number,"month"?: string,"pending_paise"?: number | null,"students"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "monthly_stats_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "monthly_stats_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "monthly_stats_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"notes": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"chapter_id": string | null,"created_at": string,"created_by": string,"deleted_at": string | null,"description": string | null,"file_id": string,"id": string,"subject_id": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"chapter_id"?: string | null,"created_at"?: string,"created_by": string,"deleted_at"?: string | null,"description"?: string | null,"file_id": string,"id"?: string,"subject_id": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"chapter_id"?: string | null,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"description"?: string | null,"file_id"?: string,"id"?: string,"subject_id"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notes_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notes_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notes_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notes_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notes_chapter_id_fkey"
      columns: ["chapter_id"]
isOneToOne: false
      referencedRelation: "chapters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notes_file_id_fkey"
      columns: ["file_id"]
isOneToOne: true
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notes_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_outbox": {
                  Row: {
                    "attempts": number,"centre_id": string,"channel": string,"created_at": string,"id": string,"last_error": string | null,"locked_at": string | null,"next_attempt_at": string,"notification_id": string,"sent_at": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"centre_id"?: string,"channel": string,"created_at"?: string,"id"?: string,"last_error"?: string | null,"locked_at"?: string | null,"next_attempt_at"?: string,"notification_id": string,"sent_at"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "attempts"?: number,"centre_id"?: string,"channel"?: string,"created_at"?: string,"id"?: string,"last_error"?: string | null,"locked_at"?: string | null,"next_attempt_at"?: string,"notification_id"?: string,"sent_at"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_outbox_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_outbox_notification_id_fkey"
      columns: ["notification_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_outbox_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_settings": {
                  Row: {
                    "centre_id": string,"mute_announcements": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"mute_announcements"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "centre_id"?: string,"mute_announcements"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_settings_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_settings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"branch_id": string | null,"centre_id": string,"created_at": string,"data": NonNullable<Json>,"id": string,"kind": string,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"branch_id"?: string | null,"centre_id"?: string,"created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"kind": string,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"branch_id"?: string | null,"centre_id"?: string,"created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"kind"?: string,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"org_branding": {
                  Row: {
                    "centre_id": string,"id": boolean,"logo_file_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"id"?: boolean,"logo_file_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "centre_id"?: string,"id"?: boolean,"logo_file_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_branding_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: true
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "org_branding_logo_file_id_fkey"
      columns: ["logo_file_id"]
isOneToOne: false
      referencedRelation: "files"
      referencedColumns: ["id"]
    }
                  ]
                },"parent_links": {
                  Row: {
                    "centre_id": string,"created_at": string,"created_by": string | null,"id": string,"parent_id": string,"relation": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"parent_id": string,"relation": string,"student_id": string
                  }
                  Update: {
                    "centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"parent_id"?: string,"relation"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "parent_links_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "parent_links_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "parent_links_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "parent_links_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"pay_line_lectures_kept": {
                  Row: {
                    "batch_name": string,"centre_id": string,"ends_at": string,"lecture_id": string,"line_id": string,"marked": boolean,"minutes": number,"starts_at": string,"subject_name": string,"substitute": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "batch_name": string,"centre_id"?: string,"ends_at": string,"lecture_id": string,"line_id": string,"marked": boolean,"minutes": number,"starts_at": string,"subject_name": string,"substitute": boolean
                  }
                  Update: {
                    "batch_name"?: string,"centre_id"?: string,"ends_at"?: string,"lecture_id"?: string,"line_id"?: string,"marked"?: boolean,"minutes"?: number,"starts_at"?: string,"subject_name"?: string,"substitute"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "pay_line_lectures_kept_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pay_line_lectures_kept_lecture_id_fkey"
      columns: ["lecture_id"]
isOneToOne: false
      referencedRelation: "lectures"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pay_line_lectures_kept_line_id_fkey"
      columns: ["line_id"]
isOneToOne: false
      referencedRelation: "pay_lines"
      referencedColumns: ["id"]
    }
                  ]
                },"pay_lines": {
                  Row: {
                    "adjustment_note": string | null,"adjustment_paise": number,"base_paise": number,"branch_id": string,"centre_id": string,"computed_at": string,"created_at": string,"id": string,"lectures": number,"minutes": number,"pay_model": string,"period_id": string,"rate_paise": number,"teacher_id": string,"unmarked": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adjustment_note"?: string | null,"adjustment_paise"?: number,"base_paise"?: number,"branch_id": string,"centre_id"?: string,"computed_at"?: string,"created_at"?: string,"id"?: string,"lectures"?: number,"minutes"?: number,"pay_model": string,"period_id": string,"rate_paise": number,"teacher_id": string,"unmarked"?: number,"updated_at"?: string
                  }
                  Update: {
                    "adjustment_note"?: string | null,"adjustment_paise"?: number,"base_paise"?: number,"branch_id"?: string,"centre_id"?: string,"computed_at"?: string,"created_at"?: string,"id"?: string,"lectures"?: number,"minutes"?: number,"pay_model"?: string,"period_id"?: string,"rate_paise"?: number,"teacher_id"?: string,"unmarked"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pay_lines_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pay_lines_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pay_lines_period_id_fkey"
      columns: ["period_id"]
isOneToOne: false
      referencedRelation: "pay_periods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pay_lines_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"pay_periods": {
                  Row: {
                    "branch_id": string,"centre_id": string,"closed_at": string | null,"closed_by": string | null,"created_at": string,"created_by": string | null,"id": string,"month": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"closed_at"?: string | null,"closed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"month": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"closed_at"?: string | null,"closed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"month"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pay_periods_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pay_periods_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pay_periods_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pay_periods_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "academic_year_id": string,"amount_paise": number,"branch_id": string,"centre_id": string,"created_at": string,"id": string,"mode": string,"paid_on": string,"plan_id": string,"reason": string | null,"received_by": string | null,"reference": string | null,"request_key": string | null,"reverses_payment_id": string | null,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"amount_paise": number,"branch_id": string,"centre_id"?: string,"created_at"?: string,"id"?: string,"mode": string,"paid_on": string,"plan_id": string,"reason"?: string | null,"received_by"?: string | null,"reference"?: string | null,"request_key"?: string | null,"reverses_payment_id"?: string | null,"student_id": string
                  }
                  Update: {
                    "academic_year_id"?: string,"amount_paise"?: number,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"id"?: string,"mode"?: string,"paid_on"?: string,"plan_id"?: string,"reason"?: string | null,"received_by"?: string | null,"reference"?: string | null,"request_key"?: string | null,"reverses_payment_id"?: string | null,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "fee_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_received_by_fkey"
      columns: ["received_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_reverses_payment_id_fkey"
      columns: ["reverses_payment_id"]
isOneToOne: true
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"payouts": {
                  Row: {
                    "amount_paise": number,"branch_id": string,"cancel_reason": string | null,"cancelled_at": string | null,"cancelled_by": string | null,"centre_id": string,"created_at": string,"id": string,"line_id": string,"mode": string,"note": string | null,"paid_by": string | null,"paid_on": string,"period_id": string,"reference": string | null,"teacher_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"branch_id": string,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"centre_id"?: string,"created_at"?: string,"id"?: string,"line_id": string,"mode": string,"note"?: string | null,"paid_by"?: string | null,"paid_on": string,"period_id": string,"reference"?: string | null,"teacher_id": string,"updated_at"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"branch_id"?: string,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"centre_id"?: string,"created_at"?: string,"id"?: string,"line_id"?: string,"mode"?: string,"note"?: string | null,"paid_by"?: string | null,"paid_on"?: string,"period_id"?: string,"reference"?: string | null,"teacher_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payouts_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payouts_cancelled_by_fkey"
      columns: ["cancelled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payouts_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payouts_line_id_fkey"
      columns: ["line_id"]
isOneToOne: false
      referencedRelation: "pay_lines"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payouts_paid_by_fkey"
      columns: ["paid_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payouts_period_id_fkey"
      columns: ["period_id"]
isOneToOne: false
      referencedRelation: "pay_periods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payouts_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "audience": string,"branch_limit": number | null,"code": string,"created_at": string,"features": (string)[],"is_custom": boolean,"is_internal": boolean,"monthly_price_paise": number | null,"name": string,"razorpay_plan_monthly": string | null,"razorpay_plan_yearly": string | null,"show_on_website": boolean,"sort": number,"staff_limit": number | null,"storage_gb": number | null,"student_limit": number | null,"updated_at": string,"yearly_price_paise": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: string,"branch_limit"?: number | null,"code": string,"created_at"?: string,"features"?: (string)[],"is_custom"?: boolean,"is_internal"?: boolean,"monthly_price_paise"?: number | null,"name": string,"razorpay_plan_monthly"?: string | null,"razorpay_plan_yearly"?: string | null,"show_on_website"?: boolean,"sort"?: number,"staff_limit"?: number | null,"storage_gb"?: number | null,"student_limit"?: number | null,"updated_at"?: string,"yearly_price_paise"?: number | null
                  }
                  Update: {
                    "audience"?: string,"branch_limit"?: number | null,"code"?: string,"created_at"?: string,"features"?: (string)[],"is_custom"?: boolean,"is_internal"?: boolean,"monthly_price_paise"?: number | null,"name"?: string,"razorpay_plan_monthly"?: string | null,"razorpay_plan_yearly"?: string | null,"show_on_website"?: boolean,"sort"?: number,"staff_limit"?: number | null,"storage_gb"?: number | null,"student_limit"?: number | null,"updated_at"?: string,"yearly_price_paise"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"platform_settings": {
                  Row: {
                    "key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"platform_staff": {
                  Row: {
                    "created_at": string,"full_name": string,"is_active": boolean,"role": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name": string,"is_active"?: boolean,"role": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string,"is_active"?: boolean,"role"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"policy_versions": {
                  Row: {
                    "created_at": string,"id": string,"is_current": boolean,"published_at": string,"sections": NonNullable<Json>,"title": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_current"?: boolean,"published_at"?: string,"sections": NonNullable<Json>,"title": string,"version": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_current"?: boolean,"published_at"?: string,"sections"?: NonNullable<Json>,"title"?: string,"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"problem_reports": {
                  Row: {
                    "app_version": string | null,"branch_id": string | null,"centre_id": string,"created_at": string,"id": string,"message": string,"platform": string | null,"reporter_id": string,"resolved_at": string | null,"resolved_by": string | null,"role": string,"screen": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app_version"?: string | null,"branch_id"?: string | null,"centre_id"?: string,"created_at"?: string,"id"?: string,"message": string,"platform"?: string | null,"reporter_id": string,"resolved_at"?: string | null,"resolved_by"?: string | null,"role": string,"screen"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "app_version"?: string | null,"branch_id"?: string | null,"centre_id"?: string,"created_at"?: string,"id"?: string,"message"?: string,"platform"?: string | null,"reporter_id"?: string,"resolved_at"?: string | null,"resolved_by"?: string | null,"role"?: string,"screen"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "problem_reports_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "problem_reports_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "problem_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "problem_reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "address": string | null,"anonymised_at": string | null,"avatar_file_id": string | null,"centre_id": string,"contact_email": string | null,"contact_phone": string | null,"created_at": string,"date_of_birth": string | null,"deleted_at": string | null,"full_name": string,"id": string,"is_active": boolean,"must_change_password": boolean,"role": string,"updated_at": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"anonymised_at"?: string | null,"avatar_file_id"?: string | null,"centre_id"?: string,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"date_of_birth"?: string | null,"deleted_at"?: string | null,"full_name": string,"id": string,"is_active"?: boolean,"must_change_password"?: boolean,"role": string,"updated_at"?: string,"username": string
                  }
                  Update: {
                    "address"?: string | null,"anonymised_at"?: string | null,"avatar_file_id"?: string | null,"centre_id"?: string,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"date_of_birth"?: string | null,"deleted_at"?: string | null,"full_name"?: string,"id"?: string,"is_active"?: boolean,"must_change_password"?: boolean,"role"?: string,"updated_at"?: string,"username"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_avatar_file_id_fkey"
      columns: ["avatar_file_id"]
isOneToOne: false
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"push_tokens": {
                  Row: {
                    "centre_id": string,"created_at": string,"device_name": string | null,"id": string,"last_seen_at": string,"platform": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"created_at"?: string,"device_name"?: string | null,"id"?: string,"last_seen_at"?: string,"platform": string,"token": string,"user_id": string
                  }
                  Update: {
                    "centre_id"?: string,"created_at"?: string,"device_name"?: string | null,"id"?: string,"last_seen_at"?: string,"platform"?: string,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tokens_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "push_tokens_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"quiz_answers": {
                  Row: {
                    "answer_text": string | null,"attempt_id": string,"centre_id": string,"choice": number | null,"marks": number | null,"question_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer_text"?: string | null,"attempt_id": string,"centre_id"?: string,"choice"?: number | null,"marks"?: number | null,"question_id": string
                  }
                  Update: {
                    "answer_text"?: string | null,"attempt_id"?: string,"centre_id"?: string,"choice"?: number | null,"marks"?: number | null,"question_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_answers_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "quiz_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_answers_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_answers_question_id_fkey"
      columns: ["question_id"]
isOneToOne: false
      referencedRelation: "quiz_questions"
      referencedColumns: ["id"]
    }
                  ]
                },"quiz_attempts": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"created_at": string,"graded_at": string | null,"graded_by": string | null,"id": string,"marks": number | null,"quiz_id": string,"reply": string | null,"student_id": string,"submitted_at": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"graded_at"?: string | null,"graded_by"?: string | null,"id"?: string,"marks"?: number | null,"quiz_id": string,"reply"?: string | null,"student_id": string,"submitted_at"?: string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"graded_at"?: string | null,"graded_by"?: string | null,"id"?: string,"marks"?: number | null,"quiz_id"?: string,"reply"?: string | null,"student_id"?: string,"submitted_at"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_attempts_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_attempts_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_attempts_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_attempts_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_attempts_graded_by_fkey"
      columns: ["graded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_attempts_quiz_id_fkey"
      columns: ["quiz_id"]
isOneToOne: false
      referencedRelation: "quizzes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_attempts_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"quiz_questions": {
                  Row: {
                    "centre_id": string,"correct_option": number | null,"id": string,"kind": string,"marks": number,"options": (string)[] | null,"position": number,"prompt": string,"quiz_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"correct_option"?: number | null,"id"?: string,"kind": string,"marks": number,"options"?: (string)[] | null,"position": number,"prompt": string,"quiz_id": string
                  }
                  Update: {
                    "centre_id"?: string,"correct_option"?: number | null,"id"?: string,"kind"?: string,"marks"?: number,"options"?: (string)[] | null,"position"?: number,"prompt"?: string,"quiz_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_questions_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quiz_questions_quiz_id_fkey"
      columns: ["quiz_id"]
isOneToOne: false
      referencedRelation: "quizzes"
      referencedColumns: ["id"]
    }
                  ]
                },"quizzes": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"closes_at": string,"created_at": string,"created_by": string,"deleted_at": string | null,"id": string,"instructions": string | null,"published_at": string | null,"status": string,"subject_id": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"closes_at": string,"created_at"?: string,"created_by": string,"deleted_at"?: string | null,"id"?: string,"instructions"?: string | null,"published_at"?: string | null,"status"?: string,"subject_id": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"closes_at"?: string,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"id"?: string,"instructions"?: string | null,"published_at"?: string | null,"status"?: string,"subject_id"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quizzes_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quizzes_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quizzes_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quizzes_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quizzes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quizzes_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"receipt_counters": {
                  Row: {
                    "academic_year_id": string,"branch_id": string,"centre_id": string,"last_no": number
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"branch_id": string,"centre_id"?: string,"last_no"?: number
                  }
                  Update: {
                    "academic_year_id"?: string,"branch_id"?: string,"centre_id"?: string,"last_no"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "receipt_counters_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receipt_counters_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receipt_counters_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"receipts": {
                  Row: {
                    "academic_year_id": string,"branch_id": string,"centre_id": string,"created_at": string,"file_id": string | null,"id": string,"number": string,"payment_id": string,"running_no": number,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"file_id"?: string | null,"id"?: string,"number": string,"payment_id": string,"running_no": number,"student_id": string
                  }
                  Update: {
                    "academic_year_id"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"file_id"?: string | null,"id"?: string,"number"?: string,"payment_id"?: string,"running_no"?: number,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "receipts_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receipts_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receipts_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receipts_file_id_fkey"
      columns: ["file_id"]
isOneToOne: false
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receipts_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: true
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receipts_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"recordings": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"created_at": string,"created_by": string,"deleted_at": string | null,"id": string,"lecture_id": string | null,"subject_id": string,"title": string,"updated_at": string,"youtube_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"created_by": string,"deleted_at"?: string | null,"id"?: string,"lecture_id"?: string | null,"subject_id": string,"title": string,"updated_at"?: string,"youtube_id": string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"id"?: string,"lecture_id"?: string | null,"subject_id"?: string,"title"?: string,"updated_at"?: string,"youtube_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recordings_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordings_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordings_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordings_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordings_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordings_lecture_id_fkey"
      columns: ["lecture_id"]
isOneToOne: false
      referencedRelation: "lectures"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordings_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"refunds": {
                  Row: {
                    "academic_year_id": string,"amount_paise": number,"branch_id": string,"centre_id": string,"created_at": string,"created_by": string | null,"id": string,"mode": string,"plan_id": string,"reason": string,"reference": string | null,"refunded_on": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"amount_paise": number,"branch_id": string,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"mode": string,"plan_id": string,"reason": string,"reference"?: string | null,"refunded_on": string,"student_id": string
                  }
                  Update: {
                    "academic_year_id"?: string,"amount_paise"?: number,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"mode"?: string,"plan_id"?: string,"reason"?: string,"reference"?: string | null,"refunded_on"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "refunds_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "fee_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"report_cards": {
                  Row: {
                    "academic_year_id": string,"branch_id": string,"centre_id": string,"exam_id": string,"file_id": string,"made_at": string,"made_by": string | null,"outdated_at": string | null,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"branch_id": string,"centre_id"?: string,"exam_id": string,"file_id": string,"made_at"?: string,"made_by"?: string | null,"outdated_at"?: string | null,"student_id": string
                  }
                  Update: {
                    "academic_year_id"?: string,"branch_id"?: string,"centre_id"?: string,"exam_id"?: string,"file_id"?: string,"made_at"?: string,"made_by"?: string | null,"outdated_at"?: string | null,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "report_cards_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "report_cards_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "report_cards_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "report_cards_exam_id_fkey"
      columns: ["exam_id"]
isOneToOne: false
      referencedRelation: "exams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "report_cards_file_id_fkey"
      columns: ["file_id"]
isOneToOne: false
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "report_cards_made_by_fkey"
      columns: ["made_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "report_cards_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"reset_requests": {
                  Row: {
                    "centre_id": string,"id": number,"requested_at": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"id"?: never,"requested_at"?: string,"username": string
                  }
                  Update: {
                    "centre_id"?: string,"id"?: never,"requested_at"?: string,"username"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reset_requests_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"rooms": {
                  Row: {
                    "branch_id": string,"capacity": number,"centre_id": string,"created_at": string,"id": string,"is_active": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"capacity": number,"centre_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"capacity"?: number,"centre_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rooms_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rooms_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"scheduled_moves": {
                  Row: {
                    "applied_at": string | null,"centre_id": string,"created_at": string,"created_by": string | null,"enrolment_id": string,"id": string,"skipped": boolean,"starts_on": string,"student_id": string,"to_batch_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "applied_at"?: string | null,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"enrolment_id": string,"id"?: string,"skipped"?: boolean,"starts_on": string,"student_id": string,"to_batch_id": string
                  }
                  Update: {
                    "applied_at"?: string | null,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"enrolment_id"?: string,"id"?: string,"skipped"?: boolean,"starts_on"?: string,"student_id"?: string,"to_batch_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "scheduled_moves_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scheduled_moves_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scheduled_moves_enrolment_id_fkey"
      columns: ["enrolment_id"]
isOneToOne: false
      referencedRelation: "enrolments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scheduled_moves_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scheduled_moves_to_batch_id_fkey"
      columns: ["to_batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    }
                  ]
                },"site_leads": {
                  Row: {
                    "best_time": string | null,"centre_kind": string | null,"centre_name": string | null,"created_at": string,"email": string | null,"id": string,"kind": string,"message": string | null,"name": string,"phone": string | null,"size": string | null,"topic": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "best_time"?: string | null,"centre_kind"?: string | null,"centre_name"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"kind": string,"message"?: string | null,"name": string,"phone"?: string | null,"size"?: string | null,"topic"?: string | null
                  }
                  Update: {
                    "best_time"?: string | null,"centre_kind"?: string | null,"centre_name"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"kind"?: string,"message"?: string | null,"name"?: string,"phone"?: string | null,"size"?: string | null,"topic"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"staff_branches": {
                  Row: {
                    "branch_id": string,"centre_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"created_at"?: string,"user_id": string
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_branches_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_branches_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_branches_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_permission_levels": {
                  Row: {
                    "centre_id": string,"level": number,"permission": string,"updated_at": string,"updated_by": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"level": number,"permission": string,"updated_at"?: string,"updated_by"?: string | null,"user_id": string
                  }
                  Update: {
                    "centre_id"?: string,"level"?: number,"permission"?: string,"updated_at"?: string,"updated_by"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_permission_levels_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_permission_levels_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_permission_levels_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"students": {
                  Row: {
                    "address": string | null,"admission_no": string,"admitted_on": string,"branch_id": string,"centre_id": string,"created_at": string,"date_of_birth": string | null,"id": string,"parent_email": string | null,"parent_name": string | null,"parent_phone": string | null,"school_name": string | null,"student_phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"admission_no": string,"admitted_on"?: string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"date_of_birth"?: string | null,"id": string,"parent_email"?: string | null,"parent_name"?: string | null,"parent_phone"?: string | null,"school_name"?: string | null,"student_phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"admission_no"?: string,"admitted_on"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"date_of_birth"?: string | null,"id"?: string,"parent_email"?: string | null,"parent_name"?: string | null,"parent_phone"?: string | null,"school_name"?: string | null,"student_phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "students_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_id_fkey"
      columns: ["id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"subjects": {
                  Row: {
                    "branch_id": string,"centre_id": string,"created_at": string,"id": string,"is_active": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subjects_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subjects_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    }
                  ]
                },"submission_drafts": {
                  Row: {
                    "assignment_id": string,"centre_id": string,"file_ids": (string)[],"note": string | null,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignment_id": string,"centre_id"?: string,"file_ids"?: (string)[],"note"?: string | null,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "assignment_id"?: string,"centre_id"?: string,"file_ids"?: (string)[],"note"?: string | null,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "submission_drafts_assignment_id_fkey"
      columns: ["assignment_id"]
isOneToOne: false
      referencedRelation: "assignments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submission_drafts_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submission_drafts_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"submission_files": {
                  Row: {
                    "centre_id": string,"file_id": string,"position": number,"submission_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"file_id": string,"position": number,"submission_id": string
                  }
                  Update: {
                    "centre_id"?: string,"file_id"?: string,"position"?: number,"submission_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "submission_files_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submission_files_file_id_fkey"
      columns: ["file_id"]
isOneToOne: true
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submission_files_submission_id_fkey"
      columns: ["submission_id"]
isOneToOne: false
      referencedRelation: "submissions"
      referencedColumns: ["id"]
    }
                  ]
                },"submissions": {
                  Row: {
                    "academic_year_id": string,"assignment_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"created_at": string,"graded_at": string | null,"graded_by": string | null,"id": string,"marks": number | null,"note": string | null,"reply": string | null,"student_id": string,"submitted_at": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"assignment_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"graded_at"?: string | null,"graded_by"?: string | null,"id"?: string,"marks"?: number | null,"note"?: string | null,"reply"?: string | null,"student_id": string,"submitted_at"?: string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"assignment_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"graded_at"?: string | null,"graded_by"?: string | null,"id"?: string,"marks"?: number | null,"note"?: string | null,"reply"?: string | null,"student_id"?: string,"submitted_at"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "submissions_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submissions_assignment_id_fkey"
      columns: ["assignment_id"]
isOneToOne: false
      referencedRelation: "assignments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submissions_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submissions_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submissions_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submissions_graded_by_fkey"
      columns: ["graded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submissions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"substitutions": {
                  Row: {
                    "branch_id": string,"centre_id": string,"created_at": string,"id": string,"leave_id": string | null,"lecture_id": string,"original_teacher_id": string,"set_by": string | null,"substitute_teacher_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"created_at"?: string,"id"?: string,"leave_id"?: string | null,"lecture_id": string,"original_teacher_id": string,"set_by"?: string | null,"substitute_teacher_id": string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"created_at"?: string,"id"?: string,"leave_id"?: string | null,"lecture_id"?: string,"original_teacher_id"?: string,"set_by"?: string | null,"substitute_teacher_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "substitutions_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "substitutions_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "substitutions_leave_id_fkey"
      columns: ["leave_id"]
isOneToOne: false
      referencedRelation: "teacher_leaves"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "substitutions_lecture_id_fkey"
      columns: ["lecture_id"]
isOneToOne: true
      referencedRelation: "lectures"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "substitutions_original_teacher_id_fkey"
      columns: ["original_teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "substitutions_set_by_fkey"
      columns: ["set_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "substitutions_substitute_teacher_id_fkey"
      columns: ["substitute_teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"support_access_grants": {
                  Row: {
                    "centre_id": string,"created_at": string,"ends_at": string,"granted_by": string,"id": string,"note": string | null,"revoked_at": string | null,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"created_at"?: string,"ends_at": string,"granted_by": string,"id"?: string,"note"?: string | null,"revoked_at"?: string | null,"starts_at"?: string
                  }
                  Update: {
                    "centre_id"?: string,"created_at"?: string,"ends_at"?: string,"granted_by"?: string,"id"?: string,"note"?: string | null,"revoked_at"?: string | null,"starts_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_access_grants_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_access_grants_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"support_sessions": {
                  Row: {
                    "centre_id": string,"ended_at": string | null,"ends_at": string,"grant_id": string,"id": string,"reason": string,"staff_id": string,"started_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"ended_at"?: string | null,"ends_at": string,"grant_id": string,"id"?: string,"reason": string,"staff_id": string,"started_at"?: string
                  }
                  Update: {
                    "centre_id"?: string,"ended_at"?: string | null,"ends_at"?: string,"grant_id"?: string,"id"?: string,"reason"?: string,"staff_id"?: string,"started_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_sessions_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_sessions_grant_id_fkey"
      columns: ["grant_id"]
isOneToOne: false
      referencedRelation: "support_access_grants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_sessions_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "platform_staff"
      referencedColumns: ["user_id"]
    }
                  ]
                },"support_tickets": {
                  Row: {
                    "centre_id": string,"created_at": string,"id": string,"priority": string,"raised_by": string | null,"status": string,"subject": string,"updated_at": string,"waiting_since": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"created_at"?: string,"id"?: string,"priority"?: string,"raised_by"?: string | null,"status"?: string,"subject": string,"updated_at"?: string,"waiting_since"?: string | null
                  }
                  Update: {
                    "centre_id"?: string,"created_at"?: string,"id"?: string,"priority"?: string,"raised_by"?: string | null,"status"?: string,"subject"?: string,"updated_at"?: string,"waiting_since"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_tickets_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_tickets_raised_by_fkey"
      columns: ["raised_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_assignments": {
                  Row: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id": string,"created_at": string,"ends_on": string | null,"id": string,"starts_on": string,"subject_id": string,"teacher_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"batch_id": string,"branch_id": string,"centre_id"?: string,"created_at"?: string,"ends_on"?: string | null,"id"?: string,"starts_on": string,"subject_id": string,"teacher_id": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"batch_id"?: string,"branch_id"?: string,"centre_id"?: string,"created_at"?: string,"ends_on"?: string | null,"id"?: string,"starts_on"?: string,"subject_id"?: string,"teacher_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_assignments_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_assignments_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_assignments_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_assignments_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_assignments_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_assignments_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_leaves": {
                  Row: {
                    "centre_id": string,"created_at": string,"decided_at": string | null,"decided_by": string | null,"decision_note": string | null,"from_date": string,"id": string,"reason": string,"status": string,"teacher_id": string,"to_date": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_note"?: string | null,"from_date": string,"id"?: string,"reason": string,"status"?: string,"teacher_id": string,"to_date": string,"updated_at"?: string
                  }
                  Update: {
                    "centre_id"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_note"?: string | null,"from_date"?: string,"id"?: string,"reason"?: string,"status"?: string,"teacher_id"?: string,"to_date"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_leaves_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_leaves_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_leaves_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_pay_terms": {
                  Row: {
                    "branch_id": string,"centre_id": string,"created_at": string,"created_by": string | null,"effective_month": string,"id": string,"pay_model": string,"rate_paise": number,"teacher_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"effective_month": string,"id"?: string,"pay_model": string,"rate_paise": number,"teacher_id": string
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"created_at"?: string,"created_by"?: string | null,"effective_month"?: string,"id"?: string,"pay_model"?: string,"rate_paise"?: number,"teacher_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_pay_terms_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_pay_terms_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_pay_terms_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_pay_terms_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_subjects": {
                  Row: {
                    "branch_id": string,"centre_id": string,"created_at": string,"subject_id": string,"teacher_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"centre_id"?: string,"created_at"?: string,"subject_id": string,"teacher_id": string
                  }
                  Update: {
                    "branch_id"?: string,"centre_id"?: string,"created_at"?: string,"subject_id"?: string,"teacher_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_subjects_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_subjects_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_subjects_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_subjects_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"teachers": {
                  Row: {
                    "centre_id": string,"created_at": string,"id": string,"pay_model": string,"rate_paise": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "centre_id"?: string,"created_at"?: string,"id": string,"pay_model"?: string,"rate_paise"?: number,"updated_at"?: string
                  }
                  Update: {
                    "centre_id"?: string,"created_at"?: string,"id"?: string,"pay_model"?: string,"rate_paise"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teachers_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teachers_id_fkey"
      columns: ["id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ticket_messages": {
                  Row: {
                    "author_id": string,"author_name": string,"body": string,"centre_id": string,"created_at": string,"from_centre": boolean,"id": string,"is_private": boolean,"ticket_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"author_name": string,"body": string,"centre_id"?: string,"created_at"?: string,"from_centre": boolean,"id"?: string,"is_private"?: boolean,"ticket_id": string
                  }
                  Update: {
                    "author_id"?: string,"author_name"?: string,"body"?: string,"centre_id"?: string,"created_at"?: string,"from_centre"?: boolean,"id"?: string,"is_private"?: boolean,"ticket_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ticket_messages_centre_id_fkey"
      columns: ["centre_id"]
isOneToOne: false
      referencedRelation: "centres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ticket_messages_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "support_tickets"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_fee_adjustment":
{ Args: { "p_amount": number,"p_kind": string,"p_plan": string,"p_reason": string }; Returns: string
                           },
"add_teacher_branch":
{ Args: { "p_branch": string,"p_user": string }; Returns: undefined
                           },
"adjust_pay_line":
{ Args: { "p_amount": number,"p_line": string,"p_note": string }; Returns: undefined
                           },
"adopt_definer_functions":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"announcement_list":
{ Args: { "p_branch"?: string,"p_limit"?: number,"p_status"?: string }; Returns: {
              "audience_role": string,"author_id": string,"author_name": string,"batch_id": string,"batch_name": string,"body": string,"branch_id": string,"branch_name": string,"can_decide": boolean,"can_edit": boolean,"class_id": string,"class_name": string,"created_at": string,"file_id": string,"file_mime": string,"file_name": string,"file_size": number,"id": string,"publish_at": string,"published_at": string,"reject_reason": string,"status": string,"title": string
            }[]
                           },
"anonymise_due":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"anonymise_person":
{ Args: { "p_user": string }; Returns: undefined
                           },
"apply_class":
{ Args: { "p_branch_ids": (string)[],"p_is_active": boolean,"p_name": string,"p_original_name": string,"p_sort_order": number }; Returns: number
                           },
"apply_late_fines":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"apply_scheduled_moves":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"apply_subject":
{ Args: { "p_academic_year_id"?: string,"p_batch_ids"?: (string)[],"p_branch_ids": (string)[],"p_is_active": boolean,"p_name": string,"p_original_name": string }; Returns: number
                           },
"ask_child_data_request":
{ Args: { "p_kind": string,"p_note"?: string,"p_student": string }; Returns: string
                           },
"ask_data_request":
{ Args: { "p_kind": string,"p_note"?: string,"p_requested_by": string }; Returns: string
                           },
"ask_doubt":
{ Args: { "p_batch": string,"p_body": string,"p_file"?: string,"p_subject": string }; Returns: string
                           },
"assignment_detail":
{ Args: { "p_id": string }; Returns: {
              "author_name": string,"batch_id": string,"batch_name": string,"branch_id": string,"can_edit": boolean,"can_grade": boolean,"closes_at": string,"created_at": string,"due_at": string,"file_id": string,"id": string,"instructions": string,"max_marks": number,"subject_id": string,"subject_name": string,"title": string
            }[]
                           },
"assignment_list":
{ Args: { "p_batch": string,"p_subject": string }; Returns: {
              "author_name": string,"can_edit": boolean,"closes_at": string,"created_at": string,"due_at": string,"file_id": string,"file_mime": string,"file_name": string,"file_size": number,"graded": number,"id": string,"instructions": string,"max_marks": number,"my_marks": number,"my_submitted_at": string,"students": number,"submitted": number,"title": string
            }[]
                           },
"attach_receipt_file":
{ Args: { "p_key": string,"p_receipt": string,"p_size": number }; Returns: string
                           },
"attach_report_card":
{ Args: { "p_by": string,"p_exam": string,"p_key": string,"p_size": number,"p_student": string }; Returns: string
                           },
"attendance_board":
{ Args: { "p_branch"?: string,"p_day": string,"p_teacher"?: string }; Returns: {
              "absent": number,"batch_id": string,"batch_name": string,"ends_at": string,"late": number,"lecture_id": string,"marked": boolean,"on_holiday": boolean,"on_leave": number,"present": number,"room_name": string,"starts_at": string,"status": string,"students": number,"subject_name": string,"teacher_id": string,"teacher_name": string
            }[]
                           },
"attendance_sheet":
{ Args: { "p_lecture": string }; Returns: {
              "admission_no": string,"full_name": string,"marked_at": string,"on_leave": boolean,"status": string,"student_id": string
            }[]
                           },
"audience_count":
{ Args: { "p_batch": string,"p_branch": string,"p_class": string,"p_role": string }; Returns: number
                           },
"audience_members":
{ Args: { "p_batch": string,"p_branch": string,"p_class": string,"p_role": string }; Returns: {
              "role": string,"user_id": string
            }[]
                           },
"audit_list":
{ Args: { "p_before"?: number,"p_branch"?: string,"p_from"?: string,"p_limit"?: number,"p_table"?: string,"p_to"?: string }; Returns: {
              "action": string,"actor_id": string,"actor_name": string,"after": Json,"before": Json,"branch_id": string,"branch_name": string,"changed": (string)[],"id": number,"occurred_at": string,"row_id": string,"table_name": string
            }[]
                           },
"audit_tables":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"batch_starts_on":
{ Args: { "p_batch": string }; Returns: string
                           },
"begin_upload":
{ Args: { "p_area": string,"p_branch": string,"p_mime": string,"p_name": string,"p_size": number }; Returns: {
              "id": string,"object_key": string
            }[]
                           },
"billing_centre_of":
{ Args: { "p_subscription": string }; Returns: string
                           },
"billing_checkout_context":
{ Args: { "p_centre": string,"p_cycle": string,"p_plan": string }; Returns: Json
                           },
"billing_log_event":
{ Args: { "p_centre": string,"p_event": string,"p_event_id": string,"p_payload": Json }; Returns: boolean
                           },
"billing_plan_of":
{ Args: { "p_razorpay_plan": string }; Returns: {
              "code": string,"cycle": string
            }[]
                           },
"billing_quote":
{ Args: { "p_cycle": string,"p_plan": string }; Returns: Json
                           },
"billing_redeem_coupon":
{ Args: { "p_centre": string,"p_coupon": string,"p_plan": string }; Returns: undefined
                           },
"billing_set_cancel":
{ Args: { "p_cancel_at": string,"p_centre": string }; Returns: undefined
                           },
"billing_set_subscription":
{ Args: { "p_centre": string,"p_pending_cycle"?: string,"p_pending_plan"?: string,"p_subscription": string }; Returns: undefined
                           },
"billing_subscription_event":
{ Args: { "p_centre": string,"p_event": string,"p_period_end"?: string,"p_reason"?: string }; Returns: undefined
                           },
"billing_tick":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"branch_pay_terms":
{ Args: { "p_branch": string,"p_month"?: string }; Returns: {
              "pay_model": string,"rate_paise": number,"teacher_id": string
            }[]
                           },
"can_act":
{ Args: { "branch": string,"permission": string }; Returns: boolean
                           },
"can_change_lecture":
{ Args: { "p_branch": string,"p_teacher": string }; Returns: boolean
                           },
"can_edit_content":
{ Args: { "p_author": string,"p_batch": string,"p_branch": string,"p_subject": string }; Returns: boolean
                           },
"can_edit_details":
{ Args: { "p_user": string }; Returns: boolean
                           },
"can_manage_person":
{ Args: { "p_action"?: string,"p_user": string }; Returns: boolean
                           },
"can_mark_attendance":
{ Args: { "p_branch": string,"p_teacher": string }; Returns: boolean
                           },
"can_post_content":
{ Args: { "p_batch": string,"p_branch": string,"p_subject": string }; Returns: boolean
                           },
"can_read_announcement":
{ Args: { "p_author": string,"p_batch": string,"p_branch": string,"p_class": string,"p_role": string,"p_status": string }; Returns: boolean
                           },
"can_read_audit_row":
{ Args: { "p_branch": string,"p_table": string }; Returns: boolean
                           },
"can_read_branch":
{ Args: { "p_branch": string }; Returns: boolean
                           },
"can_read_pay_line":
{ Args: { "p_line": string }; Returns: boolean
                           },
"can_see_avatar":
{ Args: { "p_file": string }; Returns: boolean
                           },
"can_see_doubt":
{ Args: { "p_doubt": string }; Returns: boolean
                           },
"can_see_exam":
{ Args: { "p_exam": string }; Returns: boolean
                           },
"can_see_lecture":
{ Args: { "p_batch": string,"p_branch": string,"p_subject": string,"p_teacher": string }; Returns: boolean
                           },
"can_see_library":
{ Args: { "p_branch": string }; Returns: boolean
                           },
"can_see_quiz":
{ Args: { "p_quiz": string }; Returns: boolean
                           },
"can_see_subject_marks":
{ Args: { "p_exam_subject": string }; Returns: boolean
                           },
"can_see_submission":
{ Args: { "p_assignment": string,"p_student": string }; Returns: boolean
                           },
"can_upload_file":
{ Args: { "p_area": string,"p_branch": string }; Returns: boolean
                           },
"can_view_announcement_file":
{ Args: { "p_file": string }; Returns: boolean
                           },
"can_view_chat_file":
{ Args: { "p_file": string }; Returns: boolean
                           },
"can_view_content_file":
{ Args: { "p_file": string }; Returns: boolean
                           },
"can_view_doubt_file":
{ Args: { "p_file": string }; Returns: boolean
                           },
"can_view_file":
{ Args: { "p_area": string,"p_branch": string }; Returns: boolean
                           },
"can_view_submission_file":
{ Args: { "p_file": string }; Returns: boolean
                           },
"cancel_lecture":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           },
"cancel_payout":
{ Args: { "p_payout": string,"p_reason": string }; Returns: undefined
                           },
"centre_code_available":
{ Args: { "p_code": string }; Returns: boolean
                           },
"centre_data_export":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"centre_default":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"centre_policies_get":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"centre_policy":
{ Args: { "p_key": string }; Returns: string
                           },
"centre_public":
{ Args: { "p_code": string }; Returns: {
              "brand_accent": string,"brand_primary": string,"code": string,"name": string,"status": string
            }[]
                           },
"chat_add_members":
{ Args: { "p_conversation": string,"p_members": (string)[] }; Returns: number
                           },
"chat_approvers":
{ Args: { "p_branch": string }; Returns: string[]
                           },
"chat_broadcast":
{ Args: { "p_conversation": string,"p_event": string,"p_users": (string)[] }; Returns: undefined
                           },
"chat_can_decide":
{ Args: { "p_branch": string }; Returns: boolean
                           },
"chat_can_message":
{ Args: { "p_from": string,"p_to": string }; Returns: boolean
                           },
"chat_can_review":
{ Args: { "p_branches": (string)[] }; Returns: boolean
                           },
"chat_clear":
{ Args: { "p_conversation": string }; Returns: undefined
                           },
"chat_common_groups":
{ Args: { "p_conversation": string }; Returns: {
              "id": string,"member_count": number,"name": string
            }[]
                           },
"chat_conversation":
{ Args: { "p_conversation": string }; Returns: {
              "blocked_me": boolean,"can_send": boolean,"created_at": string,"created_by": string,"created_by_name": string,"has_blocked": boolean,"has_left": boolean,"id": string,"is_admin": boolean,"is_favourite": boolean,"is_muted": boolean,"is_pinned": boolean,"kind": string,"member_count": number,"member_names": (string)[],"other_avatar_file_id": string,"other_detail": string,"other_id": string,"other_role": string,"status": string,"title": string
            }[]
                           },
"chat_create_group":
{ Args: { "p_members": (string)[],"p_name": string }; Returns: {
              "id": string,"status": string
            }[]
                           },
"chat_decide_group":
{ Args: { "p_approve": boolean,"p_conversation": string }; Returns: undefined
                           },
"chat_ensure_admin":
{ Args: { "p_conversation": string }; Returns: undefined
                           },
"chat_group_admin":
{ Args: { "p_conversation": string }; Returns: {
              "branch_id": string | null,
"centre_id": string,
"created_at": string,
"created_by": string,
"decided_at": string | null,
"decided_by": string | null,
"direct_key": string | null,
"id": string,
"kind": string,
"last_message_at": string | null,
"name": string | null,
"status": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "chat_conversations"
        isOneToOne: true
        isSetofReturn: false
      } },
"chat_group_requests":
{ Args: Record<PropertyKey, never>; Returns: {
              "can_decide": boolean,"created_at": string,"created_by": string,"creator_name": string,"decided_at": string,"decided_by_name": string,"id": string,"member_count": number,"members": Json,"mine": boolean,"name": string,"status": string
            }[]
                           },
"chat_hide":
{ Args: { "p_conversation": string }; Returns: undefined
                           },
"chat_leave":
{ Args: { "p_conversation": string }; Returns: undefined
                           },
"chat_list":
{ Args: Record<PropertyKey, never>; Returns: {
              "has_blocked": boolean,"has_left": boolean,"id": string,"is_favourite": boolean,"is_muted": boolean,"is_pinned": boolean,"kind": string,"last_at": string,"last_body": string,"last_event": string,"last_file_name": string,"last_kind": string,"last_sender_id": string,"last_sender_name": string,"last_target_name": string,"member_count": number,"other_avatar_file_id": string,"other_id": string,"other_role": string,"title": string,"unread": number
            }[]
                           },
"chat_mark_read":
{ Args: { "p_conversation": string }; Returns: undefined
                           },
"chat_member_ids":
{ Args: { "p_conversation": string }; Returns: (string)[]
                           },
"chat_members_list":
{ Args: { "p_conversation": string }; Returns: {
              "avatar_file_id": string,"detail": string,"full_name": string,"is_admin": boolean,"is_me": boolean,"role": string,"user_id": string
            }[]
                           },
"chat_messages_page":
{ Args: { "p_before"?: string,"p_conversation": string,"p_kinds"?: (string)[],"p_limit"?: number }; Returns: {
              "body": string,"created_at": string,"event": string,"file_id": string,"file_mime": string,"file_name": string,"file_size": number,"id": string,"kind": string,"link_url": string,"mine": boolean,"read_by_all": boolean,"sender_id": string,"sender_name": string,"sender_role": string,"target_name": string
            }[]
                           },
"chat_my_abilities":
{ Args: Record<PropertyKey, never>; Returns: {
              "can_approve": boolean,"can_create_group": boolean,"group_needs_approval": boolean
            }[]
                           },
"chat_my_membership":
{ Args: { "p_conversation": string }; Returns: {
              "centre_id": string,
"cleared_at": string | null,
"conversation_id": string,
"has_blocked": boolean,
"hidden_at": string | null,
"is_admin": boolean,
"is_favourite": boolean,
"is_muted": boolean,
"is_pinned": boolean,
"joined_at": string,
"last_read_at": string,
"left_at": string | null,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "chat_members"
        isOneToOne: true
        isSetofReturn: false
      } },
"chat_open_direct":
{ Args: { "p_other": string }; Returns: string
                           },
"chat_pair_ok":
{ Args: { "p_a": string,"p_b": string }; Returns: boolean
                           },
"chat_parent_children":
{ Args: { "p_parent": string }; Returns: (string)[]
                           },
"chat_people":
{ Args: { "p_search"?: string }; Returns: {
              "allowed": boolean,"avatar_file_id": string,"detail": string,"full_name": string,"role": string,"user_id": string
            }[]
                           },
"chat_person_branches":
{ Args: { "p_user": string }; Returns: (string)[]
                           },
"chat_person_detail":
{ Args: { "p_user": string }; Returns: string
                           },
"chat_policy":
{ Args: { "p_key": string }; Returns: string
                           },
"chat_queue_push":
{ Args: { "p_message": string }; Returns: undefined
                           },
"chat_remove_member":
{ Args: { "p_conversation": string,"p_user": string }; Returns: undefined
                           },
"chat_rename_group":
{ Args: { "p_conversation": string,"p_name": string }; Returns: undefined
                           },
"chat_report":
{ Args: { "p_conversation": string }; Returns: string
                           },
"chat_report_list":
{ Args: { "p_id"?: string,"p_status"?: string }; Returns: {
              "closed_at": string,"closed_by_name": string,"conversation_id": string,"conversation_kind": string,"conversation_name": string,"created_at": string,"id": string,"message_count": number,"messages": Json,"reported_name": string,"reported_role": string,"reporter_name": string,"reporter_role": string,"status": string
            }[]
                           },
"chat_send":
{ Args: { "p_body"?: string,"p_client_id"?: string,"p_conversation": string,"p_file"?: string,"p_kind": string,"p_link_url"?: string }; Returns: string
                           },
"chat_set_block":
{ Args: { "p_blocked": boolean,"p_conversation": string }; Returns: undefined
                           },
"chat_set_flags":
{ Args: { "p_conversation": string,"p_favourite"?: boolean,"p_muted"?: boolean,"p_pinned"?: boolean }; Returns: undefined
                           },
"chat_set_report_status":
{ Args: { "p_closed": boolean,"p_report": string }; Returns: undefined
                           },
"chat_system_line":
{ Args: { "p_actor": string,"p_body"?: string,"p_conversation": string,"p_event": string,"p_target"?: string }; Returns: string
                           },
"chat_teaches":
{ Args: { "p_student": string,"p_teacher": string }; Returns: boolean
                           },
"chat_unread_total":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"check_announcement_file":
{ Args: { "p_file": string }; Returns: undefined
                           },
"check_content_file":
{ Args: { "p_branch": string,"p_file": string }; Returns: undefined
                           },
"check_doubt_file":
{ Args: { "p_branch": string,"p_file": string }; Returns: undefined
                           },
"check_report_access":
{ Args: { "p_branch": string,"p_fees": boolean }; Returns: undefined
                           },
"check_report_range":
{ Args: { "p_from": string,"p_to": string }; Returns: undefined
                           },
"check_request":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"child_leave_preview":
{ Args: { "p_from": string,"p_student": string,"p_to": string }; Returns: {
              "lecture_id": string,"starts_at": string,"subject_name": string
            }[]
                           },
"child_lectures":
{ Args: { "p_from": string,"p_student": string,"p_to": string }; Returns: {
              "attendance": string,"ends_at": string,"is_online": boolean,"lecture_id": string,"room_name": string,"starts_at": string,"status": string,"subject_name": string,"teacher_name": string
            }[]
                           },
"child_receipt":
{ Args: { "p_receipt": string }; Returns: Json
                           },
"child_updates":
{ Args: { "p_limit"?: number,"p_student": string }; Returns: {
              "author_name": string,"author_role": string,"body": string,"id": string,"published_at": string,"title": string
            }[]
                           },
"claim_chat_push":
{ Args: { "p_limit"?: number }; Returns: {
              "body": string,"data": Json,"first_name": string,"id": string,"is_student": boolean,"title": string,"tokens": (string)[],"user_id": string
            }[]
                           },
"claim_outbox":
{ Args: { "p_limit"?: number }; Returns: {
              "body": string,"channel": string,"data": Json,"email": string,"first_name": string,"id": string,"kind": string,"title": string,"tokens": (string)[],"user_id": string
            }[]
                           },
"claim_purge_files":
{ Args: { "p_limit"?: number }; Returns: string[]
                           },
"close_centre":
{ Args: { "p_code": string,"p_reason"?: string }; Returns: string
                           },
"close_pay_period":
{ Args: { "p_period": string }; Returns: undefined
                           },
"compute_pay_lines":
{ Args: { "p_period": string }; Returns: undefined
                           },
"content_list":
{ Args: { "p_batch": string,"p_subject": string }; Returns: {
              "author_name": string,"body": string,"can_edit": boolean,"created_at": string,"file_id": string,"file_mime": string,"file_name": string,"file_size": number,"id": string,"kind": string,"lecture_id": string,"lecture_starts_at": string,"title": string,"updated_at": string,"youtube_id": string
            }[]
                           },
"content_subjects":
{ Args: { "p_branch"?: string,"p_year"?: string }; Returns: {
              "assignments": number,"batch_id": string,"batch_name": string,"branch_id": string,"can_post": boolean,"class_notes": number,"last_posted_at": string,"notes": number,"recordings": number,"subject_id": string,"subject_name": string
            }[]
                           },
"content_target":
{ Args: { "p_batch": string,"p_subject": string }; Returns: string
                           },
"copy_year_setup":
{ Args: { "p_branch"?: string,"p_from": string,"p_to": string }; Returns: {
              "batches_copied": number,"batches_skipped": number,"branch_id": string,"branch_name": string,"fees_copied": number,"subjects_copied": number
            }[]
                           },
"coupon_quote":
{ Args: { "p_code": string,"p_plan": string }; Returns: Json
                           },
"create_account_rows":
{ Args: { "p_branch_ids": (string)[],"p_details"?: Json,"p_full_name": string,"p_role": string,"p_user_id": string,"p_username": string }; Returns: Json
                           },
"create_centre":
{ Args: { "p_city"?: string,"p_code": string,"p_kind": string,"p_name": string,"p_owner_name": string,"p_phone"?: string,"p_students"?: string,"p_user_id": string }; Returns: string
                           },
"create_fee_plan":
{ Args: { "p_discount"?: number,"p_note"?: string,"p_opening_due"?: number,"p_scholarship"?: number,"p_student": string }; Returns: string
                           },
"create_fee_plan_in":
{ Args: { "p_batch": string,"p_discount"?: number,"p_note"?: string,"p_opening_due"?: number,"p_scholarship"?: number,"p_student": string }; Returns: string
                           },
"create_parent_rows":
{ Args: { "p_email"?: string,"p_full_name": string,"p_phone"?: string,"p_relation": string,"p_student": string,"p_user_id": string,"p_username": string }; Returns: Json
                           },
"current_user_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"dashboard_overview":
{ Args: { "p_branch"?: string }; Returns: {
              "attendance_today": number,"branch_id": string,"branch_name": string,"collected_month_paise": number,"dues_paise": number,"lectures_marked": number,"lectures_today": number,"lectures_unmarked": number,"open_leave": number,"overdue_students": number,"posts_waiting": number,"students": number
            }[]
                           },
"dashboard_trend":
{ Args: { "p_branch"?: string,"p_period"?: string }; Returns: {
              "attendance_pct": number,"branch_id": string,"collected_paise": number,"label": string,"pending_paise": number,"period_start": string,"students": number
            }[]
                           },
"decide_announcement":
{ Args: { "p_approve": boolean,"p_id": string,"p_reason": string }; Returns: undefined
                           },
"decide_leave":
{ Args: { "p_approve": boolean,"p_call_note": string,"p_id": string }; Returns: undefined
                           },
"decide_lecture_change":
{ Args: { "p_approve": boolean,"p_id": string,"p_note"?: string }; Returns: undefined
                           },
"decide_teacher_leave":
{ Args: { "p_approve": boolean,"p_id": string,"p_note": string }; Returns: undefined
                           },
"delete_announcement":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_assignment":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_content":
{ Args: { "p_id": string,"p_kind": string }; Returns: undefined
                           },
"delete_doubt":
{ Args: { "p_doubt": string }; Returns: undefined
                           },
"delete_enquiry":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_exam":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_my_account":
{ Args: { "p_reason"?: string }; Returns: string
                           },
"delete_person":
{ Args: { "p_user": string }; Returns: undefined
                           },
"delete_quiz":
{ Args: { "p_id": string }; Returns: undefined
                           },
"deleted_items":
{ Args: { "p_branch": string }; Returns: {
              "deleted_at": string,"detail": string,"id": string,"kind": string,"title": string
            }[]
                           },
"doubt_detail":
{ Args: { "p_doubt": string }; Returns: Json
                           },
"doubt_list":
{ Args: { "p_batch": string,"p_subject": string }; Returns: {
              "answered_at": string,"body": string,"created_at": string,"has_file": boolean,"hidden": boolean,"id": string,"last_activity_at": string,"mine": boolean,"replies": number,"student_id": string,"student_name": string
            }[]
                           },
"drop_push_tokens":
{ Args: { "p_tokens": (string)[] }; Returns: undefined
                           },
"email_of":
{ Args: { "p_user": string }; Returns: string
                           },
"end_series":
{ Args: { "p_id": string,"p_last_day"?: string }; Returns: undefined
                           },
"enquiry_followups_due":
{ Args: { "p_branch"?: string }; Returns: number
                           },
"enquiry_list":
{ Args: { "p_branch"?: string,"p_id"?: string }; Returns: {
              "branch_id": string,"branch_name": string,"class_id": string,"class_name": string,"converted_student_id": string,"converted_student_name": string,"created_at": string,"created_by_name": string,"email": string,"follow_up_on": string,"id": string,"notes": string,"parent_name": string,"phone": string,"school_name": string,"source": string,"status": string,"student_name": string,"updated_at": string
            }[]
                           },
"exam_detail":
{ Args: { "p_id": string }; Returns: Json
                           },
"exam_list":
{ Args: { "p_branch"?: string,"p_year"?: string }; Returns: {
              "batch_id": string,"batch_name": string,"branch_id": string,"can_manage": boolean,"ends_on": string,"id": string,"marks_entered": number,"marks_expected": number,"name": string,"results_published_at": string,"starts_on": string,"students": number,"subjects": number
            }[]
                           },
"exam_marks_sheet":
{ Args: { "p_exam_subject": string }; Returns: {
              "absent": boolean,"admission_no": string,"entered": boolean,"full_name": string,"marks": number,"student_id": string
            }[]
                           },
"exam_students":
{ Args: { "p_exam": string }; Returns: string[]
                           },
"feature_on":
{ Args: { "p_name": string }; Returns: boolean
                           },
"fee_dues":
{ Args: { "p_branch"?: string }; Returns: {
              "admission_no": string,"batch_name": string,"branch_id": string,"due_now_paise": number,"full_name": string,"installments_due": number,"last_paid_on": string,"outstanding_paise": number,"overdue_days": number,"plan_id": string,"student_id": string,"total_paise": number
            }[]
                           },
"fee_installment_status":
{ Args: { "p_plan": string }; Returns: {
              "amount_paise": number,"covered_paise": number,"due_on": string,"installment_id": string,"seq": number,"status": string
            }[]
                           },
"fee_plan_for_change":
{ Args: { "p_plan": string }; Returns: {
              "academic_year_id": string,
"batch_id": string,
"branch_id": string,
"carried_from_plan_id": string | null,
"centre_id": string,
"created_at": string,
"created_by": string | null,
"id": string,
"opening_due_paise": number,
"plan_type": string,
"returned_due_paise": number,
"student_id": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "fee_plans"
        isOneToOne: true
        isSetofReturn: false
      } },
"fee_plan_totals":
{ Args: { "p_plan": string }; Returns: {
              "carried_paise": number,"discounts_paise": number,"due_now_paise": number,"fines_paise": number,"installments_due_paise": number,"installments_paise": number,"opening_paise": number,"outstanding_paise": number,"paid_paise": number,"refunded_paise": number,"scholarships_paise": number,"waivers_paise": number
            }[]
                           },
"fee_reminder_preview":
{ Args: { "p_plans": (string)[] }; Returns: {
              "amount_paise": number,"full_name": string,"message": string,"plan_id": string,"sent_today": boolean
            }[]
                           },
"fee_reminder_text":
{ Args: { "p_plan": string }; Returns: {
              "amount_paise": number,"message": string
            }[]
                           },
"file_extension":
{ Args: { "p_mime": string }; Returns: string
                           },
"find_parents":
{ Args: { "p_query": string }; Returns: {
              "children": string,"contact_phone": string,"full_name": string,"parent_id": string,"username": string
            }[]
                           },
"find_teacher":
{ Args: { "p_username": string }; Returns: {
              "full_name": string,"id": string
            }[]
                           },
"fine_settings":
{ Args: { "p_branch": string }; Returns: {
              "amount_paise": number,"enabled": boolean,"grace_days": number,"updated_at": string
            }[]
                           },
"finish_account_deletion":
{ Args: { "p_user": string }; Returns: undefined
                           },
"finish_centre_close":
{ Args: { "p_centre": string }; Returns: undefined
                           },
"finish_chat_push":
{ Args: { "p_error"?: string,"p_id": string,"p_ok": boolean }; Returns: undefined
                           },
"finish_onboarding":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"finish_outbox":
{ Args: { "p_error"?: string,"p_id": string,"p_ok": boolean }; Returns: undefined
                           },
"finish_purge_files":
{ Args: { "p_keys": (string)[] }; Returns: number
                           },
"finish_upload":
{ Args: { "p_file": string,"p_size": number,"p_user": string }; Returns: undefined
                           },
"format_inr":
{ Args: { "p_paise": number }; Returns: string
                           },
"give_consent":
{ Args: { "p_device": string,"p_given_by_name": string,"p_policy_version_id": string,"p_relation": string }; Returns: undefined
                           },
"grade_quiz_attempt":
{ Args: { "p_attempt": string,"p_marks": Json,"p_reply": string }; Returns: undefined
                           },
"grade_submission":
{ Args: { "p_marks": number,"p_reply": string,"p_submission": string }; Returns: undefined
                           },
"grading_queue":
{ Args: { "p_assignment": string }; Returns: {
              "admission_no": string,"files": Json,"full_name": string,"graded_at": string,"late": boolean,"marks": number,"note": string,"reply": string,"student_id": string,"submission_id": string,"submitted_at": string
            }[]
                           },
"grant_support_access":
{ Args: { "p_minutes": number,"p_note"?: string }; Returns: string
                           },
"handle_data_request":
{ Args: { "p_note"?: string,"p_request": string,"p_status": string }; Returns: undefined
                           },
"has_level":
{ Args: { "p_min": number,"p_permission": string }; Returns: boolean
                           },
"has_perm":
{ Args: { "permission": string }; Returns: boolean
                           },
"hide_doubt":
{ Args: { "p_doubt": string,"p_reason": string }; Returns: undefined
                           },
"hide_doubt_reply":
{ Args: { "p_reason": string,"p_reply": string }; Returns: undefined
                           },
"in_audience":
{ Args: { "p_batch": string,"p_branch": string,"p_class": string,"p_role": string,"p_user": string }; Returns: boolean
                           },
"invoice_for_pdf":
{ Args: { "p_invoice": string }; Returns: Json
                           },
"is_backend":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_parent_of":
{ Args: { "p_student": string }; Returns: boolean
                           },
"is_platform_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_staff_of":
{ Args: { "branch": string }; Returns: boolean
                           },
"ist_moment":
{ Args: { "p_at": string }; Returns: string
                           },
"kick_chat_push":
{ Args: { "p_now"?: boolean }; Returns: undefined
                           },
"kick_dispatch":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"kick_purge_files":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"leave_days":
{ Args: { "p_from": string,"p_to": string }; Returns: string
                           },
"leave_lecture_count":
{ Args: { "p_batch": string,"p_from": string,"p_to": string }; Returns: number
                           },
"leave_preview":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "lecture_id": string,"starts_at": string,"subject_name": string
            }[]
                           },
"leave_request_list":
{ Args: { "p_branch"?: string,"p_open"?: boolean }; Returns: {
              "admission_no": string,"batch_name": string,"branch_id": string,"call_note": string,"created_at": string,"decided_at": string,"decided_by_name": string,"from_date": string,"full_name": string,"id": string,"lectures": number,"parent_name": string,"parent_phone": string,"reason": string,"status": string,"student_id": string,"student_phone": string,"to_date": string
            }[]
                           },
"lecture_clashes":
{ Args: { "p_batch": string,"p_ignore_lecture"?: string,"p_ignore_series"?: string,"p_ranges": (unknown)[],"p_room": string,"p_teacher": string }; Returns: {
              "batch_name": string,"ends_at": string,"kind": string,"lecture_id": string,"starts_at": string,"subject_name": string
            }[]
                           },
"lecture_for_change":
{ Args: { "p_id": string }; Returns: {
              "academic_year_id": string,
"batch_id": string,
"branch_id": string,
"cancel_reason": string | null,
"centre_id": string,
"created_at": string,
"ends_at": string,
"id": string,
"is_custom": boolean,
"meet_link": string | null,
"room_id": string | null,
"series_date": string | null,
"series_id": string | null,
"starts_at": string,
"status": string,
"subject_id": string,
"teacher_id": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "lectures"
        isOneToOne: true
        isSetofReturn: false
      } },
"lecture_for_substitute":
{ Args: { "p_id": string }; Returns: {
              "academic_year_id": string,
"batch_id": string,
"branch_id": string,
"cancel_reason": string | null,
"centre_id": string,
"created_at": string,
"ends_at": string,
"id": string,
"is_custom": boolean,
"meet_link": string | null,
"room_id": string | null,
"series_date": string | null,
"series_id": string | null,
"starts_at": string,
"status": string,
"subject_id": string,
"teacher_id": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "lectures"
        isOneToOne: true
        isSetofReturn: false
      } },
"lecture_on_holiday":
{ Args: { "p_batch": string,"p_starts_at": string }; Returns: boolean
                           },
"lecture_roster":
{ Args: { "p_lecture": string }; Returns: {
              "student_id": string
            }[]
                           },
"library_subjects":
{ Args: Record<PropertyKey, never>; Returns: {
              "batch_id": string,"batch_name": string,"branch_id": string,"last_posted_at": string,"notes": number,"recordings": number,"subject_id": string,"subject_name": string
            }[]
                           },
"link_enquiry_student":
{ Args: { "p_id": string,"p_student": string }; Returns: undefined
                           },
"link_parent":
{ Args: { "p_parent": string,"p_relation": string,"p_student": string }; Returns: undefined
                           },
"login_of":
{ Args: { "p_user": string }; Returns: {
              "created_at": string,"email": string
            }[]
                           },
"mark_all_read":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"mark_onboarding_step":
{ Args: { "p_step": string }; Returns: undefined
                           },
"my_account_role":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_answer_draft":
{ Args: { "p_assignment": string }; Returns: Json
                           },
"my_batches":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"my_billing":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_branches":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"my_centre":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_centre_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_centre_setup":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_centre_state":
{ Args: Record<PropertyKey, never>; Returns: {
              "cancel_at": string,"centre_id": string,"code": string,"data_kept_until": string,"name": string,"paused_reason": string,"state": string,"trial_ends_at": string
            }[]
                           },
"my_children":
{ Args: Record<PropertyKey, never>; Returns: {
              "admission_no": string,"batch_name": string,"branch_name": string,"class_name": string,"full_name": string,"relation": string,"student_id": string
            }[]
                           },
"my_due_work":
{ Args: Record<PropertyKey, never>; Returns: {
              "closes_at": string,"due_at": string,"id": string,"subject_name": string,"title": string
            }[]
                           },
"my_gate":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_gate_ok":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"my_pay":
{ Args: Record<PropertyKey, never>; Returns: {
              "adjustment_note": string,"adjustment_paise": number,"base_paise": number,"branch_id": string,"branch_name": string,"lectures": number,"line_id": string,"minutes": number,"month": string,"paid_paise": number,"pay_model": string,"period_id": string,"rate_paise": number,"status": string,"total_paise": number
            }[]
                           },
"my_plan":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_platform_role":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_profile":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_role":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_submission":
{ Args: { "p_assignment": string }; Returns: {
              "files": Json,"graded_at": string,"late": boolean,"marks": number,"note": string,"reply": string,"submission_id": string,"submitted_at": string
            }[]
                           },
"my_teaching":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"next_admission_no":
{ Args: { "p_branch": string,"p_year": string }; Returns: string
                           },
"notify":
{ Args: { "p_body": string,"p_branch"?: string,"p_data"?: Json,"p_email"?: boolean,"p_kind": string,"p_title": string,"p_user": string }; Returns: string
                           },
"notify_lecture_change":
{ Args: { "p_kinds": (string)[],"p_new": Omit<Database["public"]['Tables']["lectures"]['Row'], Database["public"]['Tables']["lectures"]['ComputedFields']>,"p_old": Omit<Database["public"]['Tables']["lectures"]['Row'], Database["public"]['Tables']["lectures"]['ComputedFields']>,"p_reason": string }; Returns: undefined
                           },
"notify_teacher_admins":
{ Args: { "p_body": string,"p_kind": string,"p_screen": string,"p_teacher": string,"p_title": string }; Returns: undefined
                           },
"on_leave":
{ Args: { "p_starts_at": string,"p_student": string }; Returns: boolean
                           },
"onboarding_apply_academics":
{ Args: { "p_branch": string,"p_classes": (string)[] }; Returns: undefined
                           },
"onboarding_centre":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"onboarding_class_order":
{ Args: { "p_class": string }; Returns: number
                           },
"onboarding_default_subjects":
{ Args: { "p_class": string }; Returns: (string)[]
                           },
"onboarding_step_done":
{ Args: { "p_centre": string,"p_step": string }; Returns: undefined
                           },
"open_pay_period":
{ Args: { "p_branch": string,"p_month": string }; Returns: string
                           },
"pay_home_branch":
{ Args: { "p_teacher": string }; Returns: string
                           },
"pay_lectures":
{ Args: { "p_branch": string,"p_month": string,"p_teacher": string }; Returns: {
              "academic_year_id": string,
"batch_id": string,
"branch_id": string,
"cancel_reason": string | null,
"centre_id": string,
"created_at": string,
"ends_at": string,
"id": string,
"is_custom": boolean,
"meet_link": string | null,
"room_id": string | null,
"series_date": string | null,
"series_id": string | null,
"starts_at": string,
"status": string,
"subject_id": string,
"teacher_id": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "lectures"
        isOneToOne: false
        isSetofReturn: true
      } },
"pay_line_lectures":
{ Args: { "p_line": string }; Returns: {
              "batch_name": string,"ends_at": string,"lecture_id": string,"marked": boolean,"minutes": number,"starts_at": string,"subject_name": string,"substitute": boolean
            }[]
                           },
"pay_line_paid":
{ Args: { "p_line": string }; Returns: number
                           },
"pay_line_payouts":
{ Args: { "p_line": string }; Returns: {
              "amount_paise": number,"cancel_reason": string,"cancelled_at": string,"created_at": string,"id": string,"mode": string,"note": string,"paid_by_name": string,"paid_on": string,"reference": string
            }[]
                           },
"pay_period_for_change":
{ Args: { "p_need_open": boolean,"p_period": string }; Returns: {
              "branch_id": string,
"centre_id": string,
"closed_at": string | null,
"closed_by": string | null,
"created_at": string,
"created_by": string | null,
"id": string,
"month": string,
"status": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "pay_periods"
        isOneToOne: true
        isSetofReturn: false
      } },
"pay_period_lines":
{ Args: { "p_period": string }; Returns: {
              "adjustment_note": string,"adjustment_paise": number,"base_paise": number,"computed_at": string,"full_name": string,"lectures": number,"line_id": string,"minutes": number,"paid_paise": number,"pay_model": string,"rate_paise": number,"teacher_id": string,"total_paise": number,"unmarked": number,"username": string
            }[]
                           },
"pay_period_list":
{ Args: { "p_branch": string }; Returns: {
              "closed_at": string,"id": string,"month": string,"paid_paise": number,"status": string,"teachers": number,"total_paise": number
            }[]
                           },
"pay_terms_for":
{ Args: { "p_branch": string,"p_month": string,"p_teacher": string }; Returns: {
              "pay_model": string,"rate_paise": number
            }[]
                           },
"payments_between":
{ Args: { "p_branch": string,"p_from": string,"p_to": string }; Returns: {
              "admission_no": string,"amount_paise": number,"created_at": string,"full_name": string,"mode": string,"paid_on": string,"payment_id": string,"reason": string,"receipt_file_id": string,"receipt_id": string,"receipt_number": string,"received_by": string,"reference": string,"reversed": boolean,"reverses_payment_id": string,"student_id": string
            }[]
                           },
"plan_feature_enabled":
{ Args: { "p_feature": string }; Returns: boolean
                           },
"platform_add_staff":
{ Args: { "p_name": string,"p_role": string,"p_user": string }; Returns: undefined
                           },
"platform_cancel_delete":
{ Args: { "p_id": string }; Returns: undefined
                           },
"platform_centre":
{ Args: { "p_id": string }; Returns: Json
                           },
"platform_centres":
{ Args: { "p_filter"?: string,"p_q"?: string }; Returns: {
              "cancel_at": string,"city": string,"code": string,"created_at": string,"current_period_end": string,"id": string,"kind": string,"name": string,"paused_at": string,"plan": string,"plan_name": string,"retry_requested_at": string,"state": string,"students": number,"trial_ends_at": string
            }[]
                           },
"platform_change_plan":
{ Args: { "p_cycle"?: string,"p_id": string,"p_plan": string }; Returns: undefined
                           },
"platform_coupons":
{ Args: Record<PropertyKey, never>; Returns: {
              "code": string,"id": string,"is_live": boolean,"kind": string,"max_uses": number,"plans": (string)[],"razorpay_offer_id": string,"uses": number,"valid_until": string,"value": number
            }[]
                           },
"platform_delete_coupon":
{ Args: { "p_id": string }; Returns: undefined
                           },
"platform_delete_plan":
{ Args: { "p_code": string }; Returns: undefined
                           },
"platform_end_support":
{ Args: { "p_session": string }; Returns: undefined
                           },
"platform_extend_trial":
{ Args: { "p_days"?: number,"p_id": string }; Returns: string
                           },
"platform_me":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"platform_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"platform_plans":
{ Args: Record<PropertyKey, never>; Returns: {
              "audience": string,"branch_limit": number,"centres": number,"code": string,"features": (string)[],"is_custom": boolean,"monthly_price_paise": number,"name": string,"razorpay_plan_monthly": string,"razorpay_plan_yearly": string,"show_on_website": boolean,"sort": number,"staff_limit": number,"storage_gb": number,"student_limit": number,"yearly_price_paise": number
            }[]
                           },
"platform_reply_ticket":
{ Args: { "p_body": string,"p_id": string,"p_private"?: boolean }; Returns: undefined
                           },
"platform_retry_payment":
{ Args: { "p_id": string }; Returns: undefined
                           },
"platform_revenue":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"platform_save_coupon":
{ Args: { "p_code": string,"p_id": string,"p_kind": string,"p_max_uses": number,"p_plans": (string)[],"p_razorpay_offer_id"?: string,"p_valid_until": string,"p_value": number }; Returns: string
                           },
"platform_save_note":
{ Args: { "p_body": string,"p_id": string }; Returns: undefined
                           },
"platform_save_plan":
{ Args: { "p_audience": string,"p_branch_limit": number,"p_code": string,"p_features": (string)[],"p_monthly_price_paise": number,"p_name": string,"p_razorpay_plan_monthly"?: string,"p_razorpay_plan_yearly"?: string,"p_show_on_website": boolean,"p_staff_limit": number,"p_storage_gb": number,"p_student_limit": number,"p_yearly_price_paise": number }; Returns: string
                           },
"platform_save_staff":
{ Args: { "p_active": boolean,"p_name": string,"p_role": string,"p_user": string }; Returns: undefined
                           },
"platform_schedule_delete":
{ Args: { "p_confirm": string,"p_id": string }; Returns: string
                           },
"platform_set_coupon_live":
{ Args: { "p_id": string,"p_live": boolean }; Returns: undefined
                           },
"platform_set_paused":
{ Args: { "p_id": string,"p_paused": boolean }; Returns: string
                           },
"platform_set_ticket":
{ Args: { "p_id": string,"p_priority"?: string,"p_status": string }; Returns: undefined
                           },
"platform_start_support":
{ Args: { "p_centre": string,"p_minutes": number,"p_reason": string }; Returns: Json
                           },
"platform_support_view":
{ Args: { "p_session": string }; Returns: Json
                           },
"platform_team":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"email": string,"full_name": string,"is_active": boolean,"last_sign_in_at": string,"role": string,"user_id": string
            }[]
                           },
"platform_ticket":
{ Args: { "p_id": string }; Returns: Json
                           },
"platform_tickets":
{ Args: { "p_status"?: string }; Returns: {
              "centre_id": string,"centre_name": string,"created_at": string,"id": string,"priority": string,"status": string,"subject": string,"updated_at": string,"waiting_since": string
            }[]
                           },
"problem_list":
{ Args: { "p_status"?: string }; Returns: {
              "app_version": string,"branch_name": string,"created_at": string,"id": string,"message": string,"platform": string,"reporter_name": string,"reporter_username": string,"resolved_at": string,"role": string,"screen": string,"status": string
            }[]
                           },
"promote_students":
{ Args: { "p_from_batch": string,"p_moves": Json,"p_to_year": string }; Returns: Json
                           },
"promotion_batches":
{ Args: { "p_branch": string,"p_year": string }; Returns: {
              "active": number,"batch_id": string,"class_name": string,"moved": number,"name": string
            }[]
                           },
"promotion_candidates":
{ Args: { "p_batch": string,"p_to_year": string }; Returns: {
              "admission_no": string,"full_name": string,"next_batch_id": string,"outstanding_paise": number,"same_batch_id": string,"student_id": string
            }[]
                           },
"public_plans":
{ Args: Record<PropertyKey, never>; Returns: {
              "audience": string,"branch_limit": number,"code": string,"features": (string)[],"is_custom": boolean,"monthly_price_paise": number,"name": string,"sort": number,"staff_limit": number,"storage_gb": number,"student_limit": number,"yearly_price_paise": number
            }[]
                           },
"publish_announcement":
{ Args: { "p_id": string }; Returns: number
                           },
"publish_due_announcements":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"publish_exam_results":
{ Args: { "p_id": string }; Returns: undefined
                           },
"publish_quiz":
{ Args: { "p_id": string }; Returns: undefined
                           },
"purge_centre":
{ Args: { "p_centre": string }; Returns: Json
                           },
"purge_due_centres":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"put_quiz_questions":
{ Args: { "p_questions": Json,"p_quiz": string }; Returns: undefined
                           },
"quiz_attempt_list":
{ Args: { "p_quiz": string }; Returns: {
              "admission_no": string,"attempt_id": string,"full_name": string,"graded_at": string,"marks": number,"marks_so_far": number,"student_id": string,"submitted_at": string,"waiting": number
            }[]
                           },
"quiz_attempt_view":
{ Args: { "p_attempt"?: string,"p_quiz": string }; Returns: Json
                           },
"quiz_detail":
{ Args: { "p_id": string }; Returns: Json
                           },
"quiz_list":
{ Args: { "p_batch": string,"p_subject": string }; Returns: {
              "attempted": number,"author_name": string,"can_edit": boolean,"closes_at": string,"created_at": string,"id": string,"instructions": string,"my_marks": number,"my_submitted_at": string,"published_at": string,"questions": number,"status": string,"students": number,"title": string,"to_mark": number,"total_marks": number
            }[]
                           },
"raise_ticket":
{ Args: { "p_body": string,"p_subject": string }; Returns: string
                           },
"receipt_for_pdf":
{ Args: { "p_receipt": string }; Returns: Json
                           },
"record_billing_payment":
{ Args: { "p_centre": string,"p_cycle": string,"p_paid_via": string,"p_payment_id": string,"p_period_end": string,"p_period_start": string,"p_plan": string,"p_razorpay_invoice"?: string,"p_total_paise": number }; Returns: string
                           },
"record_payment":
{ Args: { "p_amount": number,"p_key"?: string,"p_mode": string,"p_paid_on"?: string,"p_plan": string,"p_reference"?: string }; Returns: {
              "payment_id": string,"receipt_id": string,"receipt_number": string,"replayed": boolean
            }[]
                           },
"record_payout":
{ Args: { "p_amount": number,"p_line": string,"p_mode": string,"p_note"?: string,"p_paid_on"?: string,"p_reference"?: string }; Returns: string
                           },
"record_refund":
{ Args: { "p_amount": number,"p_mode": string,"p_plan": string,"p_reason": string,"p_reference"?: string,"p_refunded_on"?: string }; Returns: string
                           },
"refresh_pay_period":
{ Args: { "p_period": string }; Returns: undefined
                           },
"refunds_between":
{ Args: { "p_branch": string,"p_from": string,"p_to": string }; Returns: {
              "admission_no": string,"amount_paise": number,"created_at": string,"full_name": string,"mode": string,"reason": string,"reference": string,"refund_id": string,"refunded_by": string,"refunded_on": string,"student_id": string
            }[]
                           },
"register_push_token":
{ Args: { "p_device"?: string,"p_platform": string,"p_token": string }; Returns: undefined
                           },
"reminded_today":
{ Args: { "p_student": string }; Returns: boolean
                           },
"remove_answer_file":
{ Args: { "p_assignment": string,"p_file": string }; Returns: undefined
                           },
"remove_push_token":
{ Args: { "p_token": string }; Returns: undefined
                           },
"remove_substitute":
{ Args: { "p_lecture": string }; Returns: undefined
                           },
"remove_teacher_branch":
{ Args: { "p_branch": string,"p_user": string }; Returns: undefined
                           },
"rename_person":
{ Args: { "p_user": string,"p_username": string }; Returns: undefined
                           },
"reopen_pay_period":
{ Args: { "p_period": string }; Returns: undefined
                           },
"reply_doubt":
{ Args: { "p_body": string,"p_doubt": string,"p_file"?: string }; Returns: string
                           },
"reply_my_ticket":
{ Args: { "p_body": string,"p_ticket": string }; Returns: undefined
                           },
"report_attendance":
{ Args: { "p_branch": string,"p_from": string,"p_to": string }; Returns: {
              "absent": number,"admission_no": string,"batch_name": string,"branch_name": string,"full_name": string,"late": number,"lectures": number,"on_leave": number,"percent": number,"present": number
            }[]
                           },
"report_card_for_pdf":
{ Args: { "p_exam": string,"p_student": string }; Returns: Json
                           },
"report_card_list":
{ Args: { "p_exam": string }; Returns: {
              "admission_no": string,"file_id": string,"full_name": string,"made_at": string,"outdated": boolean,"student_id": string
            }[]
                           },
"report_card_targets":
{ Args: { "p_exam": string,"p_students"?: (string)[] }; Returns: string[]
                           },
"report_class_performance":
{ Args: { "p_branch": string,"p_year"?: string }; Returns: {
              "absent": number,"appeared": number,"average_percent": number,"batch_name": string,"branch_name": string,"exam_name": string,"highest_percent": number,"lowest_percent": number,"max_marks": number,"pass_percent": number,"starts_on": string,"subject_name": string
            }[]
                           },
"report_dues":
{ Args: { "p_branch": string,"p_year"?: string }; Returns: {
              "admission_no": string,"batch_name": string,"branch_name": string,"carried_paise": number,"due_now_paise": number,"full_name": string,"outstanding_paise": number,"overdue_days": number,"paid_paise": number,"parent_phone": string,"total_paise": number
            }[]
                           },
"report_fee_collection":
{ Args: { "p_branch": string,"p_from": string,"p_to": string }; Returns: {
              "admission_no": string,"amount_paise": number,"batch_name": string,"branch_name": string,"entry": string,"full_name": string,"mode": string,"paid_on": string,"receipt_number": string,"received_by": string,"reference": string
            }[]
                           },
"report_problem":
{ Args: { "p_message": string,"p_platform": string,"p_screen": string,"p_version": string }; Returns: string
                           },
"report_teacher_performance":
{ Args: { "p_branch": string,"p_from": string,"p_to": string }; Returns: {
              "assignments": number,"average_percent": number,"branch_name": string,"completion_percent": number,"lectures": number,"marked_percent": number,"on_time_percent": number,"papers": number,"pass_percent": number,"teacher_name": string
            }[]
                           },
"report_year":
{ Args: { "p_year": string }; Returns: string
                           },
"request_child_leave":
{ Args: { "p_from": string,"p_reason": string,"p_student": string,"p_to": string }; Returns: string
                           },
"request_leave":
{ Args: { "p_from": string,"p_reason": string,"p_to": string }; Returns: string
                           },
"request_lecture_change":
{ Args: { "p_ends_at"?: string,"p_kind": string,"p_lecture": string,"p_reason": string,"p_room"?: string,"p_starts_at"?: string }; Returns: string
                           },
"request_teacher_leave":
{ Args: { "p_from": string,"p_reason": string,"p_to": string }; Returns: string
                           },
"require_doubt_forum":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"require_enquiries":
{ Args: { "p_branch": string }; Returns: undefined
                           },
"require_fees_adjust":
{ Args: { "p_branch": string }; Returns: undefined
                           },
"require_password_change":
{ Args: { "p_user": string }; Returns: undefined
                           },
"require_quizzes":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"require_teacher_pay":
{ Args: { "p_branch": string }; Returns: undefined
                           },
"reschedule_lecture":
{ Args: { "p_ends_at": string,"p_id": string,"p_reason"?: string,"p_room": string,"p_starts_at": string }; Returns: undefined
                           },
"reserve_reset":
{ Args: { "p_centre": string,"p_limit": number,"p_username": string }; Returns: boolean
                           },
"reserve_signup":
{ Args: { "p_email": string }; Returns: boolean
                           },
"resolve_problem":
{ Args: { "p_id": string,"p_resolved": boolean }; Returns: undefined
                           },
"restore_item":
{ Args: { "p_id": string,"p_kind": string }; Returns: undefined
                           },
"restore_lecture":
{ Args: { "p_id": string }; Returns: undefined
                           },
"restore_person":
{ Args: { "p_user": string }; Returns: undefined
                           },
"reverse_payment":
{ Args: { "p_payment": string,"p_reason": string }; Returns: string
                           },
"revoke_support_access":
{ Args: { "p_id": string }; Returns: undefined
                           },
"save_announcement":
{ Args: { "p_action": string,"p_batch": string,"p_body": string,"p_branch": string,"p_class": string,"p_file": string,"p_id": string,"p_publish_at": string,"p_role": string,"p_title": string }; Returns: string
                           },
"save_assignment":
{ Args: { "p_batch": string,"p_closes_at": string,"p_due_at": string,"p_file": string,"p_id": string,"p_instructions": string,"p_max_marks": number,"p_subject": string,"p_title": string }; Returns: string
                           },
"save_attendance":
{ Args: { "p_absent"?: (string)[],"p_late"?: (string)[],"p_lecture": string }; Returns: number
                           },
"save_billing_details":
{ Args: { "p_address": string,"p_gstin": string,"p_name": string,"p_state": string }; Returns: undefined
                           },
"save_centre_brand":
{ Args: { "p_code": string,"p_colour": string }; Returns: undefined
                           },
"save_centre_profile":
{ Args: { "p_city"?: string,"p_gstin"?: string,"p_kind": string,"p_name": string }; Returns: undefined
                           },
"save_class_note":
{ Args: { "p_body": string,"p_file": string,"p_lecture": string }; Returns: string
                           },
"save_enquiry":
{ Args: { "p_branch": string,"p_class": string,"p_email": string,"p_follow_up_on": string,"p_id": string,"p_notes": string,"p_parent_name": string,"p_phone": string,"p_school": string,"p_source": string,"p_status": string,"p_student_name": string }; Returns: string
                           },
"save_exam":
{ Args: { "p_batch": string,"p_ends_on": string,"p_id": string,"p_name": string,"p_starts_on": string,"p_subjects": Json }; Returns: string
                           },
"save_exam_marks":
{ Args: { "p_exam_subject": string,"p_rows": Json }; Returns: number
                           },
"save_fine_settings":
{ Args: { "p_amount": number,"p_branch": string,"p_enabled": boolean,"p_grace_days": number }; Returns: undefined
                           },
"save_holiday":
{ Args: { "p_batch_ids": (string)[],"p_ends_on": string,"p_reason": string,"p_replace_ids": (string)[],"p_starts_on": string }; Returns: number
                           },
"save_lecture":
{ Args: { "p_batch": string,"p_ends_at": string,"p_id": string,"p_meet_link": string,"p_room": string,"p_starts_at": string,"p_subject": string,"p_teacher": string }; Returns: string
                           },
"save_note":
{ Args: { "p_batch": string,"p_description": string,"p_file": string,"p_id": string,"p_subject": string,"p_title": string }; Returns: string
                           },
"save_onboarding_academics":
{ Args: { "p_board": string,"p_classes": (string)[],"p_mediums": (string)[] }; Returns: undefined
                           },
"save_onboarding_batch":
{ Args: { "p_class": string,"p_days": (number)[],"p_ends": string,"p_name": string,"p_room"?: string,"p_starts": string }; Returns: string
                           },
"save_onboarding_branches":
{ Args: { "p_branches": Json }; Returns: undefined
                           },
"save_quiz":
{ Args: { "p_batch": string,"p_closes_at": string,"p_id": string,"p_instructions": string,"p_questions": Json,"p_subject": string,"p_title": string }; Returns: string
                           },
"save_recording":
{ Args: { "p_batch": string,"p_id": string,"p_lecture": string,"p_link": string,"p_subject": string,"p_title": string }; Returns: string
                           },
"save_series":
{ Args: { "p_batch": string,"p_ends_at": string,"p_ends_on"?: string,"p_id": string,"p_meet_link": string,"p_room": string,"p_starts_at": string,"p_starts_on": string,"p_subject": string,"p_teacher": string,"p_weekday": number }; Returns: string
                           },
"send_fee_reminders":
{ Args: { "p_plans": (string)[] }; Returns: {
              "plan_id": string,"sent": boolean,"skipped": string
            }[]
                           },
"series_clashes":
{ Args: { "p_batch": string,"p_ends_at": string,"p_ends_on": string,"p_id": string,"p_room": string,"p_starts_at": string,"p_starts_on": string,"p_teacher": string,"p_weekday": number }; Returns: {
              "batch_name": string,"ends_at": string,"kind": string,"lecture_id": string,"starts_at": string,"subject_name": string
            }[]
                           },
"series_slots":
{ Args: { "p_ends_at": string,"p_from": string,"p_starts_at": string,"p_to": string,"p_weekday": number }; Returns: {
              "ends_at": string,"series_date": string,"starts_at": string
            }[]
                           },
"set_admin_permissions":
{ Args: { "p_permissions": (string)[],"p_user": string }; Returns: undefined
                           },
"set_branch_logo":
{ Args: { "p_branch": string,"p_file": string }; Returns: undefined
                           },
"set_centre_policies":
{ Args: { "p_policies": Json }; Returns: Json
                           },
"set_current_year":
{ Args: { "p_year_id": string }; Returns: undefined
                           },
"set_my_avatar":
{ Args: { "p_file": string }; Returns: undefined
                           },
"set_my_teaching":
{ Args: { "p_subjects": (string)[] }; Returns: Json
                           },
"set_org_logo":
{ Args: { "p_file": string }; Returns: undefined
                           },
"set_pay_terms":
{ Args: { "p_branch": string,"p_model": string,"p_month": string,"p_rate": number,"p_teacher": string }; Returns: undefined
                           },
"set_person_active":
{ Args: { "p_active": boolean,"p_user": string }; Returns: undefined
                           },
"set_person_info":
{ Args: { "p_address"?: string,"p_date_of_birth"?: string,"p_user": string }; Returns: undefined
                           },
"set_staff_levels":
{ Args: { "p_levels": Json,"p_user": string }; Returns: undefined
                           },
"set_substitute":
{ Args: { "p_lecture": string,"p_teacher": string }; Returns: undefined
                           },
"set_teacher_subjects":
{ Args: { "p_subjects": (string)[],"p_user": string }; Returns: undefined
                           },
"settle_assignment":
{ Args: { "p_assignment": string }; Returns: number
                           },
"signup_email_state":
{ Args: { "p_email": string }; Returns: string
                           },
"skip_onboarding":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"snapshot_month":
{ Args: { "p_month": string }; Returns: number
                           },
"snapshot_stats":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"staff_legacy_covers":
{ Args: { "p_switch": string }; Returns: (string)[]
                           },
"staff_legacy_switch_on":
{ Args: { "p_switch": string,"p_user": string }; Returns: boolean
                           },
"staff_level":
{ Args: { "p_permission": string,"p_user"?: string }; Returns: number
                           },
"staff_levels":
{ Args: { "p_user"?: string }; Returns: Json
                           },
"stat_attendance":
{ Args: { "p_branch": string,"p_from": string,"p_to": string }; Returns: number
                           },
"stat_collected":
{ Args: { "p_branch": string,"p_from": string,"p_to": string }; Returns: number
                           },
"stat_overdue":
{ Args: { "p_branch": string }; Returns: number
                           },
"stat_pending":
{ Args: { "p_branch": string }; Returns: number
                           },
"stat_students":
{ Args: { "p_branch": string,"p_day": string }; Returns: number
                           },
"student_attendance":
{ Args: { "p_from": string,"p_student": string,"p_to": string }; Returns: {
              "batch_name": string,"lecture_id": string,"starts_at": string,"status": string,"subject_name": string
            }[]
                           },
"student_consents":
{ Args: { "p_student": string }; Returns: {
              "given_at": string,"given_by_name": string,"id": string,"method": string,"paper_form_no": string,"policy_version": string,"relation": string,"withdrawn_at": string
            }[]
                           },
"student_data_export":
{ Args: { "p_student": string }; Returns: Json
                           },
"student_exam_results":
{ Args: { "p_student"?: string,"p_year"?: string }; Returns: Json
                           },
"student_fees":
{ Args: { "p_student": string,"p_year"?: string }; Returns: Json
                           },
"student_parents":
{ Args: { "p_student": string }; Returns: {
              "children": number,"contact_email": string,"contact_phone": string,"full_name": string,"is_active": boolean,"must_change_password": boolean,"parent_id": string,"relation": string,"username": string
            }[]
                           },
"submit_assignment":
{ Args: { "p_assignment": string,"p_files": (string)[],"p_note": string }; Returns: string
                           },
"submit_quiz":
{ Args: { "p_answers": Json,"p_quiz": string }; Returns: string
                           },
"submit_site_lead":
{ Args: { "p_best_time"?: string,"p_centre_kind"?: string,"p_centre_name"?: string,"p_email"?: string,"p_kind": string,"p_message"?: string,"p_name": string,"p_phone"?: string,"p_size"?: string,"p_topic"?: string,"p_website"?: string }; Returns: undefined
                           },
"substitute_options":
{ Args: { "p_lecture": string }; Returns: {
              "busy": boolean,"full_name": string,"on_leave": boolean,"teacher_id": string,"teaches_subject": boolean
            }[]
                           },
"suggest_centre_code":
{ Args: { "p_name": string }; Returns: string
                           },
"support_access_status":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"teacher_in_my_branches":
{ Args: { "p_teacher": string }; Returns: boolean
                           },
"teacher_leave_lectures":
{ Args: { "p_branch"?: string,"p_leave": string }; Returns: {
              "batch_name": string,"branch_id": string,"ends_at": string,"lecture_id": string,"room_name": string,"started": boolean,"starts_at": string,"status": string,"subject_id": string,"subject_name": string,"teacher_id": string,"teacher_name": string
            }[]
                           },
"teacher_leave_list":
{ Args: { "p_branch"?: string,"p_open"?: boolean }; Returns: {
              "created_at": string,"decided_at": string,"decided_by_name": string,"decision_note": string,"from_date": string,"full_name": string,"id": string,"lectures": number,"needs_substitute": number,"reason": string,"status": string,"teacher_id": string,"to_date": string,"username": string
            }[]
                           },
"teacher_leave_preview":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "batch_name": string,"branch_name": string,"lecture_id": string,"starts_at": string,"subject_name": string
            }[]
                           },
"teacher_on_leave":
{ Args: { "p_starts_at": string,"p_teacher": string }; Returns: boolean
                           },
"timetable":
{ Args: { "p_batch"?: string,"p_from": string,"p_room"?: string,"p_teacher"?: string,"p_to": string }; Returns: {
              "batch_id": string,"batch_name": string,"cancel_reason": string,"ends_at": string,"holiday_reason": string,"id": string,"is_custom": boolean,"meet_link": string,"on_holiday": boolean,"room_id": string,"room_name": string,"series_id": string,"starts_at": string,"status": string,"subject_id": string,"subject_name": string,"teacher_id": string,"teacher_name": string
            }[]
                           },
"timetable_branch":
{ Args: { "p_batch": string }; Returns: string
                           },
"to_grade":
{ Args: Record<PropertyKey, never>; Returns: {
              "assignment_id": string,"batch_name": string,"subject_name": string,"title": string,"waiting": number
            }[]
                           },
"today_ist":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"transfer_fee_split":
{ Args: { "p_plan": string }; Returns: {
              "carried_paise": number,"due_now_paise": number,"later": Json
            }[]
                           },
"transfer_preview":
{ Args: { "p_student": string }; Returns: Json
                           },
"transfer_student":
{ Args: { "p_batch": string,"p_on"?: string,"p_reason"?: string,"p_student": string }; Returns: string
                           },
"turn_in_due_drafts":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"turn_in_due_drafts_of":
{ Args: { "p_assignment": string }; Returns: number
                           },
"undo_turn_in":
{ Args: { "p_assignment": string }; Returns: Json
                           },
"unlink_parent":
{ Args: { "p_parent": string,"p_student": string }; Returns: undefined
                           },
"update_person_details":
{ Args: { "p_contact_email"?: string,"p_contact_phone"?: string,"p_full_name": string,"p_user": string }; Returns: undefined
                           },
"username_available":
{ Args: { "p_username": string }; Returns: boolean
                           },
"usernames_taken":
{ Args: { "p_names": (string)[] }; Returns: (string)[]
                           },
"waive_fine":
{ Args: { "p_fine": string,"p_reason": string }; Returns: string
                           },
"withdraw_child_leave":
{ Args: { "p_id": string }; Returns: undefined
                           },
"withdraw_leave":
{ Args: { "p_id": string }; Returns: undefined
                           },
"withdraw_lecture_change":
{ Args: { "p_id": string }; Returns: undefined
                           },
"withdraw_teacher_leave":
{ Args: { "p_id": string }; Returns: undefined
                           },
"youtube_id_of":
{ Args: { "p_link": string }; Returns: string
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
