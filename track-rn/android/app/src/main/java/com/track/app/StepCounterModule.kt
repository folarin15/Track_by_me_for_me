package com.track.app

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import kotlin.math.sqrt

class StepCounterModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext),
  SensorEventListener,
  LifecycleEventListener {

  private val sensorManager = reactContext.getSystemService(Context.SENSOR_SERVICE) as SensorManager
  private var activeSensor: Sensor? = null
  private var usingStepCounter = false
  private var running = false
  private var baseSteps: Float? = null
  private var fallbackSteps = 0
  private var peakOpen = false
  private var lastFallbackStep = 0L

  init {
    reactContext.addLifecycleEventListener(this)
  }

  override fun getName(): String = "StepCounter"

  @ReactMethod
  fun start() {
    stopSensors()
    baseSteps = null
    fallbackSteps = 0
    running = true

    val stepSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
    if (stepSensor != null) {
      usingStepCounter = true
      activeSensor = stepSensor
      sensorManager.registerListener(this, stepSensor, SensorManager.SENSOR_DELAY_NORMAL)
      emit(0, "Counting steps from the phone sensor.")
      return
    }

    val accelerometer = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    if (accelerometer != null) {
      usingStepCounter = false
      activeSensor = accelerometer
      sensorManager.registerListener(this, accelerometer, SensorManager.SENSOR_DELAY_GAME)
      emit(0, "Using Vivo Y1s-compatible motion counting.")
      return
    }

    running = false
    emit(0, "No step or motion sensor was found on this phone.")
  }

  @ReactMethod
  fun stop() {
    stopSensors()
  }

  override fun onSensorChanged(event: SensorEvent) {
    if (!running) return

    if (usingStepCounter && event.sensor.type == Sensor.TYPE_STEP_COUNTER) {
      val first = baseSteps
      if (first == null) {
        baseSteps = event.values[0]
        emit(0, "Counting steps from the phone sensor.")
      } else {
        emit((event.values[0] - first).toInt().coerceAtLeast(0), "Counting steps from the phone sensor.")
      }
      return
    }

    if (!usingStepCounter && event.sensor.type == Sensor.TYPE_ACCELEROMETER) {
      val x = event.values[0]
      val y = event.values[1]
      val z = event.values[2]
      val magnitude = sqrt(x * x + y * y + z * z)
      val now = System.currentTimeMillis()
      if (!peakOpen && magnitude > 11.7f && now - lastFallbackStep > 330L) {
        peakOpen = true
        lastFallbackStep = now
        fallbackSteps += 1
        emit(fallbackSteps, "Using Vivo Y1s-compatible motion counting.")
      } else if (peakOpen && magnitude < 10.2f) {
        peakOpen = false
      }
    }
  }

  override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

  override fun onHostPause() = Unit

  override fun onHostResume() = Unit

  override fun onHostDestroy() {
    stopSensors()
  }

  private fun stopSensors() {
    sensorManager.unregisterListener(this)
    activeSensor = null
    running = false
  }

  private fun emit(steps: Int, status: String) {
    val payload = com.facebook.react.bridge.Arguments.createMap().apply {
      putInt("steps", steps)
      putString("status", status)
    }
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("TrackStepUpdate", payload)
  }
}
