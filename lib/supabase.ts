"use client";
import { createClient,type SupabaseClient } from "@supabase/supabase-js";
let cached:{url:string;key:string;client:SupabaseClient}|null=null;
export function getSupabase(url:string,key:string):SupabaseClient|null{
 if(!url||!key)return null;
 try{const normalized=new URL(url).origin;if(cached?.url===normalized&&cached.key===key)return cached.client;const client=createClient(normalized,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});cached={url:normalized,key,client};return client;}catch{return null;}
}