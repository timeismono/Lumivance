package com.lumivance.app.data

import com.lumivance.app.BuildConfig
import java.net.HttpURLConnection
import java.net.URL

/** This installation trusts only its build-provisioned service. */
object ServiceConnection {
    val baseUrl = BuildConfig.IDENTITY_API_BASE.trimEnd('/')

    fun open(url: URL): HttpURLConnection =
        (url.openConnection() as HttpURLConnection).apply {
            instanceFollowRedirects = false
        }
}
