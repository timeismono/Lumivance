package com.lumivance.app.identity

import android.content.Context
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import org.json.JSONObject

/**
 * Local-only biometric / device-credential unlock.
 * NEVER treated as server authentication. Does not upload or store biometric templates.
 */
object LocalBiometricGate {
    fun statusJson(context: Context): String {
        val mgr = BiometricManager.from(context)
        val canStrong = mgr.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
        val canDevice = mgr.canAuthenticate(BiometricManager.Authenticators.DEVICE_CREDENTIAL)
        val available =
            canStrong == BiometricManager.BIOMETRIC_SUCCESS ||
                canDevice == BiometricManager.BIOMETRIC_SUCCESS
        return JSONObject()
            .put("type", "biometricStatus")
            .put("ok", true)
            .put("available", available)
            .put("biometricStrong", canStrong == BiometricManager.BIOMETRIC_SUCCESS)
            .put("deviceCredential", canDevice == BiometricManager.BIOMETRIC_SUCCESS)
            .put("serverAuthenticated", false)
            .put(
                "message",
                if (available) "可用于本机应用保护"
                else "本机未配置生物识别或设备凭据",
            )
            .toString()
    }

    fun prompt(
        activity: FragmentActivity,
        onResult: (ok: Boolean, message: String) -> Unit,
    ) {
        val executor = ContextCompat.getMainExecutor(activity)
        val prompt = BiometricPrompt(
            activity,
            executor,
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    onResult(true, "本机解锁成功（非服务端登录）")
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    onResult(false, errString.toString())
                }

                override fun onAuthenticationFailed() {
                    onResult(false, "生物识别未通过")
                }
            },
        )
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle("解锁 Lumivance")
            .setSubtitle("仅保护本机应用，不会完成服务端身份认证")
            .setAllowedAuthenticators(
                BiometricManager.Authenticators.BIOMETRIC_STRONG or
                    BiometricManager.Authenticators.DEVICE_CREDENTIAL,
            )
            .build()
        prompt.authenticate(info)
    }
}
