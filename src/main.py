import os
import psycopg2
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from dotenv import load_dotenv

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class QuestionRequest(BaseModel):
    question: str
    channel_id: int
    user_id: int

llm = ChatOpenAI(model="gpt-4o-mini")
embeddings = OpenAIEmbeddings(model="text-embedding-3-small")

DATABASE_URL = os.getenv("DATABASE_URL")

@app.post("/ask")
async def ask_copilot(req: QuestionRequest):
    pregunta_vector = embeddings.embed_query(req.question)
    
    conn = psycopg2.connect(DATABASE_URL)
    cursor = conn.cursor()
    
    # Inyectar el ID de usuario en la transacción para que RLS permita leer la tabla
    cursor.execute("SELECT set_config('app.current_user_id', %s, false)", (str(req.user_id),))
    
    query = """
        SELECT u.rw_user_name, m.rw_message_content 
        FROM rw_vector v
        JOIN rw_messages m ON v.rw_message_id = m.rw_message_id
        JOIN rw_users u ON m.rw_message_sent_by = u.rw_user_id
        WHERE m.rw_message_in_channel = %s AND m.rw_message_deleted = FALSE
        ORDER BY v.rw_embedding <=> %s::vector
        LIMIT 5;
    """
    
    vector_str = f"[{','.join(map(str, pregunta_vector))}]"
    
    cursor.execute(query, (req.channel_id, vector_str))
    resultados = cursor.fetchall()
    
    # Consultar el nombre del usuario actual para darle contexto a la IA de quién pregunta
    cursor.execute("SELECT rw_user_name FROM rw_users WHERE rw_user_id = %s", (req.user_id,))
    user_row = cursor.fetchone()
    current_user_name = user_row[0] if user_row else "Usuario Desconocido"
    
    cursor.close()
    conn.close()
    
    if resultados:
        contexto_text = "\n".join([f"- {fila[0]}: {fila[1]}" for fila in resultados])
    else:
        contexto_text = "No hay mensajes anteriores en este canal."
        
    prompt = f"""
    Eres el Copiloto de IA de esta plataforma de mensajería.
    Estás hablando actualmente con el usuario: "{current_user_name}".
    Responde a la pregunta del usuario utilizando EXCLUSIVAMENTE este historial de mensajes del canal. De ninguna manera respondas preguntas acerca de mensajes de otros canales que no sea el actual.
    Si la respuesta no está en el contexto, di que no tienes informacion acerca de eso.
    
    Historial de mensajes del canal:
    {contexto_text}
    
    Pregunta de {current_user_name}: {req.question}
    """
    
    respuesta_ia = llm.invoke(prompt)
    
    return {
        "answer": respuesta_ia.content,
        "context_used": [f"{fila[0]}: {fila[1]}" for fila in resultados]
    }
