from flask import Flask, request, jsonify, render_template
from youtube_transcript_api import YouTubeTranscriptApi
from dotenv import load_dotenv
import logging
import os
import requests

# dung chung file .env voi server Node
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'backjs', '.env'))

app = Flask(__name__)

def get_transcript(video_id):
        transcript = YouTubeTranscriptApi.get_transcript(video_id)
        full_transcript = " ".join([i['text'] for i in transcript])
        return full_transcript

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/transcript', methods=['GET'])
def get_video_transcript():
    video_id = request.args.get('video_id')

    transcript = get_transcript(video_id)
    if transcript is None:
        return jsonify({'error': 'Could not retrieve transcript'}), 500

    return jsonify({'transcript': transcript})

@app.route('/summarize', methods=['POST'])
def summarize():
    transcript = (request.get_json(silent=True) or {}).get('transcript')
    if not transcript:
        return jsonify({'error': 'Missing transcript'}), 400
    key = os.environ.get('GEMINI_API_KEY')
    if not key:
        return jsonify({'error': 'Missing GEMINI_API_KEY in backjs/.env'}), 502

    model = os.environ.get('GEMINI_MODEL') or 'gemini-flash-latest'
    prompt = ('Dựa trên kịch bản YouTube đã phiên âm sau đây, hãy tạo một bản tóm tắt '
              'khoảng 500 từ.\n\n' + transcript)
    try:
        res = requests.post(
            f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
            headers={'x-goog-api-key': key},
            json={'contents': [{'role': 'user', 'parts': [{'text': prompt}]}]},
            timeout=120)
        res.raise_for_status()
        parts = res.json()['candidates'][0]['content']['parts']
    except (requests.RequestException, KeyError, IndexError, ValueError):
        logging.exception('Gemini request failed')
        return jsonify({'error': 'Could not summarize transcript'}), 502
    return jsonify({'summary': ''.join(p.get('text', '') for p in parts if not p.get('thought'))})

if __name__ == '__main__':
    app.run(debug=True, port =5500) 
