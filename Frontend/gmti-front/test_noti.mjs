import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://uloyihvpvegztkrkqudk.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVsb3lpaHZwdmVnenRrcmtxdWRrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI2NDM1OTcsImV4cCI6MjA4ODIxOTU5N30.yyEZ_QHRAuMgQxJzGjFnxlCFGwe2cAHy83IHvQxXfes'
);

async function run() {
  const { error } = await supabase.from('gastos_fijos').insert([
    {
      nombre: "TEST - VENCE HOY",
      descripcion: "OTROS",
      monto_base: 1500.50,
      dia_pago: 19,
      periodicidad: "Mensual",
      estado: "activo"
    },
    {
      nombre: "TEST - VENCE MAÑANA",
      descripcion: "SERVICIO",
      monto_base: 850.00,
      dia_pago: 20,
      periodicidad: "Mensual",
      estado: "activo"
    }
  ]);
  
  if (error) {
    console.error("Error inserting:", error);
  } else {
    console.log('Test records inserted successfully!');
  }
}

run();
