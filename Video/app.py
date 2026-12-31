from flask import Flask, request, jsonify, render_template
from youtube_transcript_api import YouTubeTranscriptApi
from dotenv import load_dotenv
import logging
import os
import anthropic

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

def get_client():
    # dong de trong trong .env nghia la chua cau hinh
    if not os.environ.get('ANTHROPIC_API_KEY'):
        os.environ.pop('ANTHROPIC_API_KEY', None)
    return anthropic.Anthropic()

@app.route('/summarize', methods=['POST'])
def summarize():
    transcript = (request.get_json(silent=True) or {}).get('transcript')
    if not transcript:
        return jsonify({'error': 'Missing transcript'}), 400
    prompt = ('Dựa trên kịch bản YouTube đã phiên âm sau đây, hãy tạo một bản tóm tắt '
              'khoảng 500 từ.\n\n' + transcript)
    try:
        with get_client().beta.messages.stream(
            model=os.environ.get('CLAUDE_MODEL') or 'claude-opus-5-6',
            max_tokens=64000,
            output_config={'effort': 'medium'},
            betas=['server-side-fallback-2026-07-01'],
            fallbacks='default',
            messages=[{'role': 'user', 'content': prompt}],
        ) as stream:
            message = stream.get_final_message()
    except anthropic.AuthenticationError:
        return jsonify({'error': 'Invalid ANTHROPIC_API_KEY'}), 502
    except (anthropic.AnthropicError, TypeError):
        # TypeError: SDK khong tim thay API key
        logging.exception('Claude request failed')
        return jsonify({'error': 'Could not summarize transcript, check ANTHROPIC_API_KEY'}), 502
    if message.stop_reason != 'end_turn':
        return jsonify({'error': 'Claude did not finish the summary'}), 502
    return jsonify({'summary': ''.join(b.text for b in message.content if b.type == 'text')})

if __name__ == '__main__':
    app.run(debug=True, port =5500) 
