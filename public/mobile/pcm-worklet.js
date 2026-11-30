class PcmCapture extends AudioWorkletProcessor {
  constructor(){super();this.sum=0;this.count=0;this.phase=0;this.buffer=new Int16Array(1600);this.offset=0;}
  process(inputs){const input=inputs[0]?.[0];if(!input)return true;for(const sample of input){this.sum+=sample;this.count++;this.phase+=16000;if(this.phase>=sampleRate){this.phase-=sampleRate;const value=Math.max(-1,Math.min(1,this.sum/this.count));this.buffer[this.offset++]=value<0?value*32768:value*32767;this.sum=0;this.count=0;if(this.offset===this.buffer.length){this.port.postMessage(this.buffer.buffer,[this.buffer.buffer]);this.buffer=new Int16Array(1600);this.offset=0;}}}return true;}
}
registerProcessor('pcm-capture',PcmCapture);
